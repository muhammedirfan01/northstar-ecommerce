// Calculate sales totals and prepare report downloads for the selected dates.

import Category from "../models/Category.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { getOrderFilter, formatOrder } from "./customerOrderService.js";
import { validateFormFields } from "../utils/formValidation.js";
import { createValidationError } from "../utils/validation.js";
import { formatCsvValue } from "./adminExportService.js";
const DAY_IN_MS = 86400000,
  INDIA_TIME_OFFSET_MS = 330 * 60000;
function getReportDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw createValidationError("Use a valid report date (YYYY-MM-DD).");
  const dateInUtc = Date.parse(value + "T00:00:00Z");
  if (
    !Number.isFinite(dateInUtc) ||
    new Date(dateInUtc).toISOString().slice(0, 10) !== value
  )
    throw createValidationError("Invalid report date.");
  return dateInUtc - INDIA_TIME_OFFSET_MS;
}
export function validateReportFilters(searchOptions, now = Date.now()) {
  validateFormFields(searchOptions.query, [
    "from",
    "to",
    "group",
    "page",
    "limit",
    "search",
    "status",
    "paymentStatus",
    "sort",
  ]);
  const {
    from = new Date(now + INDIA_TIME_OFFSET_MS - 29 * DAY_IN_MS).toISOString().slice(0, 10),
    to = new Date(now + INDIA_TIME_OFFSET_MS).toISOString().slice(0, 10),
    group = "day",
    ...orderFilters
  } = searchOptions.query;
  const start = getReportDate(from),
    end = getReportDate(to) + DAY_IN_MS;
  if (end <= start || end - start > 366 * DAY_IN_MS)
    throw createValidationError("Select a date range of up to 366 days.");
  if (!["day", "month"].includes(group))
    throw createValidationError("Invalid report grouping.");
  const { filter, query } = getOrderFilter({ ...searchOptions, query: orderFilters }, true);
  filter.createdAt = { $gte: new Date(start), $lt: new Date(end) };
  const sort = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    "total-asc": { totalAmount: 1, _id: 1 },
    "total-desc": { totalAmount: -1, _id: -1 },
  }[query.sort];
  return { filter, query, group, sort, from, to };
}
const paymentTotalsStep = {
  $set: {
    collected: {
      $cond: [
        { $in: ["$paymentStatus", ["paid", "refunded"]] },
        "$totalAmount",
        0,
      ],
    },
    legacyRefund: {
      $cond: [
        { $and: [
          { $eq: ["$refund.status", "completed"] },
          { $ne: ["$refund.reason", "duplicate_payment"] },
        ] },
        { $ifNull: ["$refund.amount", 0] },
        0,
      ],
    },
  },
};
const completedRefundStep = {
  $set: { completedRefund: { $add: ["$legacyRefund", { $ifNull: ["$itemRefundPaise", 0] }] } },
};

const productRanking = [
  {
    $match: {
      orderStatus: "delivered",
      paymentStatus: "paid",
      $nor: [
        { "returnRequest.status": "completed", "returnRequest.items.0": { $exists: false },
          "returnRequest.resolution": { $ne: "replacement" } },
      ],
    },
  },
  { $sort: { createdAt: -1, _id: -1 } },
  { $unwind: "$items" },
  {
    $set: {
      retainedQuantity: { $max: [0, { $subtract: [
        "$items.quantity",
        { $add: [
          { $ifNull: ["$items.cancelledQuantity", 0] },
          { $ifNull: ["$items.returnedQuantity", 0] },
        ] },
      ] }] },
      merchandiseLine: { $ifNull: [
        "$items.netMerchandisePaise",
        { $cond: [
          { $gt: ["$subtotal", 0] },
          { $multiply: [
            { $max: [0, { $subtract: ["$subtotal", { $ifNull: ["$discount", 0] }] }] },
            { $divide: ["$items.lineTotalPaise", "$subtotal"] },
          ] },
          0,
        ] },
      ] },
    },
  },
  { $match: { retainedQuantity: { $gt: 0 }, "items.productId": { $ne: null } } },
  {
    $group: {
      _id: "$items.productId",
      name: { $first: "$items.productName" },
      image: { $first: "$items.productImage" },
      units: { $sum: "$retainedQuantity" },
      netSales: {
        $sum: {
          $multiply: [
            { $subtract: [
              "$merchandiseLine",
              { $toLong: { $floor: { $divide: [
                { $multiply: [
                  { $toDecimal: "$merchandiseLine" },
                  { $subtract: ["$items.quantity", "$retainedQuantity"] },
                ] },
                "$items.quantity",
              ] } } },
            ] },
            { $cond: [
              { $gt: ["$collected", 0] },
              { $max: [0, { $subtract: [1, { $divide: ["$legacyRefund", "$collected"] }] }] },
              1,
            ] },
          ],
        },
      },
    },
  },
  { $sort: { units: -1, name: 1, _id: 1 } },
  {
    $lookup: {
      from: Product.collection.name,
      localField: "_id",
      foreignField: "_id",
      as: "catalogProduct",
    },
  },
  {
    $lookup: {
      from: Category.collection.name,
      localField: "catalogProduct.category",
      foreignField: "_id",
      as: "catalogCategory",
    },
  },
  {
    $lookup: {
      from: Category.collection.name,
      localField: "catalogCategory.parent",
      foreignField: "_id",
      as: "catalogParent",
    },
  },
  {
    $project: {
      _id: 0,
      id: { $toString: "$_id" },
      name: 1,
      image: 1,
      units: 1,
      netSales: { $round: ["$netSales", 0] },
      category: {
        id: { $ifNull: [{ $toString: { $arrayElemAt: ["$catalogCategory._id", 0] } }, null] },
        name: { $ifNull: [{ $arrayElemAt: ["$catalogCategory.name", 0] }, "Uncategorized"] },
        parentName: { $ifNull: [{ $arrayElemAt: ["$catalogParent.name", 0] }, ""] },
      },
    },
  },
];
export async function salesReport(requestData) {
  const { filter, query, group, sort, from, to } = validateReportFilters(requestData);
  const [reportData] = await Order.aggregate([
    { $match: filter },
    paymentTotalsStep,
    completedRefundStep,
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              orders: { $sum: 1 },
              collected: { $sum: "$collected" },
              refunded: { $sum: "$completedRefund" },
              cancelledOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "cancelled"] }, 1, 0] } },
              completedOrders: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$orderStatus", "delivered"] },
                        { $eq: ["$paymentStatus", "paid"] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              completedSales: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$orderStatus", "delivered"] },
                        { $eq: ["$paymentStatus", "paid"] },
                      ],
                    },
                    { $subtract: ["$collected", "$completedRefund"] },
                    0,
                  ],
                },
              },
            },
          },
          { $project: { _id: 0 } },
        ],
        trend: [
          {
            $group: {
              _id: {
                $dateToString: {
                  date: "$createdAt",
                  format: group === "day" ? "%Y-%m-%d" : "%Y-%m",
                  timezone: "Asia/Kolkata",
                },
              },
              orders: { $sum: 1 },
              collected: { $sum: "$collected" },
              refunded: { $sum: "$completedRefund" },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              period: "$_id",
              orders: 1,
              collected: 1,
              refunded: 1,
            },
          },
        ],
        topProducts: productRanking,
        orders: [
          { $sort: sort },
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
        ],
      },
    },
  ]);
  const summary = reportData.summary[0] || {
    orders: 0,
    collected: 0,
    refunded: 0,
    completedOrders: 0,
    completedSales: 0,
    cancelledOrders: 0,
  };
  const totalPages = Math.max(1, Math.ceil(summary.orders / query.limit));
  const page = Math.min(query.page, totalPages);
  let orders = reportData.orders;
  if (page !== query.page) {
    orders = await Order.aggregate([
      { $match: filter }, { $sort: sort }, { $skip: (page - 1) * query.limit },
      { $limit: query.limit }, paymentTotalsStep, completedRefundStep,
    ]);
  }
  return {
    status: 200,
    body: {
      success: true,
      data: {
        from,
        to,
        summary: {
          ...summary,
          netSales: summary.collected - summary.refunded,
          unitsSold: reportData.topProducts.reduce((sum, product) => sum + product.units, 0),
        },
        trend: reportData.trend,
        topProducts: reportData.topProducts,
        orders: orders.map((order) => ({
          ...formatOrder(order),
          collected: order.collected,
          completedRefund: order.completedRefund,
          netSales: order.collected - order.completedRefund,
        })),
        pagination: { page, limit: query.limit, total: summary.orders, totalPages },
      },
    },
  };
}
export async function exportSales(requestData) {
  const { filter, sort } = validateReportFilters(requestData);
  const lines = [
    [
      "Order ID",
      "Placed at UTC",
      "Customer",
      "Email",
      "Total INR",
      "Collected INR",
      "Completed refund INR",
      "Net INR",
      "Payment method",
      "Payment status",
      "Order status",
      "Campaign discount INR",
      "Coupon discount INR",
      "Coupon code",
      "Item refunds INR",
    ]
      .map(formatCsvValue)
      .join(","),
  ];
  const orders = Order.aggregate([
    { $match: filter }, { $sort: sort }, paymentTotalsStep, completedRefundStep,
  ]).cursor();
  for await (const order of orders) {
    const { collected, completedRefund: refunded } = order;
    lines.push(
      [
        order.orderId,
        order.createdAt.toISOString(),
        order.customer?.name || order.shippingAddress?.name || "",
        order.customer?.email,
        (order.totalAmount / 100).toFixed(2),
        (collected / 100).toFixed(2),
        (refunded / 100).toFixed(2),
        ((collected - refunded) / 100).toFixed(2),
        order.paymentMethod,
        order.paymentStatus,
        order.orderStatus,
        ((order.offerDiscount || 0) / 100).toFixed(2),
        ((order.couponDiscount ?? Math.max(0, (order.discount || 0) - (order.offerDiscount || 0))) / 100).toFixed(2),
        order.couponCode,
        ((order.itemRefundPaise || 0) / 100).toFixed(2),
      ]
        .map(formatCsvValue)
        .join(","),
    );
  }
  return {
    filename: "northstar-sales.csv",
    bytes: Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8"),
  };
}
