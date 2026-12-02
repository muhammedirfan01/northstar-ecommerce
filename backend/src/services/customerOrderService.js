// Show a customer their orders and handle cancellations.

import { refundItemsToWallet, refundWallet } from "./walletService.js";
import {
  applyItemAdjustment, hasItemAdjustments, parseItemSelection, resolveItemSelection, stockItems,
} from "./orderItems.js";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Coupon from "../models/Coupon.js";
import { validateOrderId, validateOrderFilters } from "../utils/orderValidation.js";
import { validateFormFields } from "../utils/formValidation.js";
import { createError } from "../utils/httpError.js";
import { ORDER_TRANSITIONS } from "../constants/orders.js";
import { restorePurchasedStock } from "./inventoryService.js";

export function formatOrder(order) {
  const value = order.toObject ? order.toObject() : order;
  const {
    _id,
    orderId,
    items,
    shippingAddress,
    subtotal,
    shippingCharge,
    tax,
    discount,
    offerDiscount,
    couponDiscount,
    appliedOffers,
    totalAmount,
    paymentMethod,
    paymentStatus,
    orderStatus,
    cancellationReason,
    cancelledAt,
    createdAt,
    statusHistory,
    returnRequest,
    refund,
    paymentHistory,
    customer,
  } = value;
  return {
    id: String(_id),
    orderId,
    items,
    couponCode: value.couponCode,
    originalTotalAmount: value.originalTotalAmount,
    itemRefundPaise: value.itemRefundPaise || 0,
    itemCancellations: (value.itemCancellations || []).map(({ items, at, reason, refundPaise }) => ({
      items, at, reason, refundPaise,
    })),
    shippingAddress,
    subtotal,
    shippingCharge,
    tax,
    discount,
    offerDiscount,
    couponDiscount,
    appliedOffers,
    totalAmount,
    paymentMethod,
    paymentStatus,
    orderStatus,
    cancellationReason,
    cancelledAt,
    createdAt,
    statusHistory,
    returnHistory: (value.returnHistory || []).map(request => ({ cycle: request.cycle || 1, reference: request.reference, resolution: request.resolution || "refund", items: request.items, refundPaise: request.refundPaise, status: request.status, replacementStatus: request.replacementStatus || "none", reason: request.reason, requestedAt: request.requestedAt, completedAt: request.completedAt, cancelledAt: request.cancelledAt, replacementDeliveredAt: request.replacementDeliveredAt, photos: request.photos || [] })),
    returnRequest: returnRequest && {
      cycle: returnRequest.cycle || 1,
      items: returnRequest.items,
      refundPaise: returnRequest.refundPaise || 0,
      replacementReleasedAt: returnRequest.replacementReleasedAt,
      resolution: returnRequest.resolution || "refund",
      replacementStatus: returnRequest.replacementStatus || "none",
      replacementReservedAt: returnRequest.replacementReservedAt,
      replacementShippedAt: returnRequest.replacementShippedAt,
      replacementDeliveredAt: returnRequest.replacementDeliveredAt,
      reference:
        returnRequest.reference ||
        (returnRequest.status !== "none" ? `RET-${orderId}` : ""),
      description: returnRequest.description,
      pickupAddress: returnRequest.pickupAddress,
      packagingConfirmed: returnRequest.packagingConfirmed,
      photos:
        returnRequest.photos?.map((photo) => ({
          id: photo.id,
          name: photo.name,
        })) || [],
      status: returnRequest.status,
      reason: returnRequest.reason,
      cancelledAt: returnRequest.cancelledAt,
      requestedAt: returnRequest.requestedAt,
      reviewedAt: returnRequest.reviewedAt,
      completedAt: returnRequest.completedAt,
      reviewNote: returnRequest.reviewNote,
    },
    refund,
    paymentHistory,
    customer: customer?.name
      ? customer
      : {
          name: value.userId?.name || shippingAddress?.name || "",
          email: value.userId?.email || "",
          phone: value.userId?.phone || shippingAddress?.phone || "",
        },
    nextStatuses:
      paymentMethod === "razorpay" && paymentStatus !== "paid"
        ? []
        : ORDER_TRANSITIONS[orderStatus] || [],
  };
}
export function getOrderFilter(requestData, admin = false) {
  const query = validateOrderFilters(requestData.query);
  const filter = admin ? {} : { userId: requestData.user.id || requestData.user._id };
  if (query.status) filter.orderStatus = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.returnStatus)
    filter["returnRequest.status"] =
      query.returnStatus === "all"
        ? { $in: ["requested", "accepted", "rejected", "completed", "cancelled"] }
        : query.returnStatus;
  if (query.timeframe) {
    const months = { "3months": 3, "6months": 6, year: 12 }[query.timeframe];
    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - months);
    filter.createdAt = { $gte: since };
  }
  if (query.search) {
    const pattern = {
      $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
    filter.$or = [
      { orderId: pattern },
      { legacyOrderId: pattern },
      { "items.productName": pattern },
      { "items.variantName": pattern },
      ...(admin
        ? [{ "customer.name": pattern }, { "customer.email": pattern }]
        : []),
    ];
  }
  return { query, filter };
}
export async function listOrders(requestData, admin = false) {
  const { query, filter } = getOrderFilter(requestData, admin);
  const total = await Order.countDocuments(filter),
    totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);
  const sort = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    "total-asc": { totalAmount: 1, _id: 1 },
    "total-desc": { totalAmount: -1, _id: -1 },
  }[query.sort];
  let records = Order.find(filter)
    .sort(sort)
    .skip((page - 1) * query.limit)
    .limit(query.limit);
  if (admin) records = records.populate("userId", "name email phone");
  const orders = await records;
  return {
    status: 200,
    body: {
      success: true,
      data: {
        orders: orders.map(formatOrder),
        pagination: { page, totalPages, total, limit: query.limit },
      },
    },
  };
}
export async function findOrder(requestData, admin = false, session = null) {
  const filter = { _id: validateOrderId(requestData.params) };
  if (!admin) filter.userId = requestData.user.id || requestData.user._id;
  let orderSearch = Order.findOne(filter).session(session);
  if (admin) orderSearch = orderSearch.populate("userId", "name email phone");
  const order = await orderSearch;
  if (!order) throw createError("Order not found.", 404);
  return order;
}
export async function getOrder(requestData, admin = false) {
  return {
    status: 200,
    body: {
      success: true,
      data: { order: formatOrder(await findOrder(requestData, admin)) },
    },
  };
}
async function releaseCoupon(order, session) {
  if (order.couponId)
    await Coupon.updateOne(
      { _id: order.couponId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session },
    );
}

function markOrderCancelled(order, reason) {
  order.orderStatus = "cancelled";
  order.cancelledAt = new Date();
  order.cancellationReason = reason;
  order.statusHistory.push({ status: "cancelled", at: order.cancelledAt });
}

async function cancelOrderItems(order, selection, requestId, reason, session) {
  const { selected, all } = resolveItemSelection(order, selection);
  const paid = order.paymentStatus === "paid";
  if (!all && !paid && (order.razorpayOrderId || order.paymentSetupUntil))
    throw createError("An online payment was started. Check payment status before cancelling individual items, or cancel the entire order.", 409);

  const amount = applyItemAdjustment(order, selected, "cancelledQuantity", all);
  if (!all && !paid) {
    const balance = order.totalAmount - amount;
    if (order.paymentMethod === "razorpay" && balance < 100)
      throw createError("The remaining amount is too low for online payment. Choose cash on delivery first.", 409);
    order.originalTotalAmount ??= order.totalAmount;
    order.totalAmount = balance;
  }
  await restorePurchasedStock(order, session, stockItems(order, selected));
  const refundPaise = await refundItemsToWallet(order, session, "cancel:" + requestId, amount, all);
  const at = new Date();
  order.itemCancellations.push({ requestId, items: selected, reason, refundPaise, at });
  if (all) {
    order.inventoryRestoredAt = at;
    await releaseCoupon(order, session);
    markOrderCancelled(order, reason);
  } else {
    order.statusHistory.push({ status: "items_cancelled", at });
  }
}

export async function cancelOrder(requestData, admin = false) {
  validateFormFields(requestData.body, ["reason", "items", "requestId"]);
  const selection = parseItemSelection(requestData.body.items);
  const requestId = requestData.body.requestId;
  if ((selection || requestId !== undefined) &&
      (!selection || typeof requestId !== "string" || !/^[a-zA-Z0-9_-]{16,80}$/.test(requestId)))
    throw createError("A valid item cancellation request ID is required.", 400);
  if (
    requestData.body.reason !== undefined &&
    (typeof requestData.body.reason !== "string" || requestData.body.reason.length > 300)
  )
    throw createError(
      "Cancellation reasons must be at most 300 characters.",
      400,
    );
  const reason = requestData.body.reason?.trim() || "";
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await findOrder(requestData, admin, session);
      const prior = requestId && order.itemCancellations?.find((entry) => entry.requestId === requestId);
      if (prior) {
        if (reason !== prior.reason || prior.items.length !== selection.length ||
            prior.items.some((item, index) => item.line !== selection[index].line || item.quantity !== selection[index].quantity))
          throw createError("This cancellation request ID was already used for different items.", 409);
        return;
      }
      if (order.orderStatus === "cancelled" && !selection) return;
      if (!["pending", "confirmed"].includes(order.orderStatus))
        throw createError("This order can no longer be cancelled.", 409);
      // A payment received after cancellation needs a refund. It must not reopen the cancelled order.
      if (order.refund?.reason === "duplicate_payment" && order.refund.status !== "completed")
        throw createError("Complete the duplicate-payment refund before cancelling or completing a return.", 409);
      if (selection || hasItemAdjustments(order)) {
        await cancelOrderItems(order, selection, requestId || ("cancel-all-" + order._id), reason, session);
        await order.save({ session });
        return;
      }
      await restorePurchasedStock(order, session);
      await releaseCoupon(order, session);
      await refundWallet(order, session, { onlineCancellation: true });
      if (order.paymentStatus === "paid")
        order.refund = {
          status: "pending",
          amount: order.totalAmount,
          method: order.paymentMethod === "cod" ? "cash" : "razorpay",
          requestedAt: new Date(),
        };
      markOrderCancelled(order, reason);
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return {
    status: 200,
    body: { success: true, data: { order: formatOrder(order) } },
  };
}
