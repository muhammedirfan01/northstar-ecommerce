// Checks real sales totals, refunds, rankings and pagination.

import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Category from "../src/models/Category.js";
import Order from "../src/models/Order.js";
import Product from "../src/models/Product.js";
import { salesReport } from "../src/services/salesReportService.js";

test(
  "sales summary, refunds, product ranking and pagination use the entire period",
  { skip: !process.env.NORTHSTAR_INTEGRATION },
  async () => {
    const database = `northstar_codex_test_${randomUUID().replaceAll("-", "")}`;
    await mongoose.connect("mongodb://127.0.0.1:27017/?replicaSet=rs0", {
      dbName: database,
      serverSelectionTimeoutMS: 5000,
    });
    try {
      const a = new mongoose.Types.ObjectId(),
        b = new mongoose.Types.ObjectId();
      const electronics = new mongoose.Types.ObjectId();
      const headphones = new mongoose.Types.ObjectId();
      const chargers = new mongoose.Types.ObjectId();
      await Category.collection.insertMany([
        { _id: electronics, name: "Electronics", nameKey: "electronics" },
        { _id: headphones, name: "Headphones", nameKey: "headphones", parent: electronics },
        { _id: chargers, name: "Chargers", nameKey: "chargers" },
      ]);
      await Product.collection.insertMany([
        { _id: a, category: chargers },
        { _id: b, category: headphones },
      ]);
      const row = (name, productId, amount, extra = {}) => ({
        orderId: name,
        createdAt: new Date("2026-11-10T04:00:00Z"),
        paymentStatus: "paid",
        orderStatus: "delivered",
        subtotal: amount,
        discount: 0,
        totalAmount: amount,
        refund: { status: "none", amount: 0 },
        items: [
          { productId, productName: name, quantity: 2, lineTotalPaise: amount },
        ],
        ...extra,
      });
      await Order.collection.insertMany([
        row("Small", a, 10000),
        row("Large", b, 40000, { discount: 5000, totalAmount: 42000 }),
        row("Partial refund", b, 20000, {
          refund: { status: "completed", amount: 10000 },
        }),
        row("Full refund", a, 30000, {
          paymentStatus: "refunded",
          refund: { status: "completed", amount: 30000 },
        }),
        row("Unpaid", a, 999999, { paymentStatus: "pending" }),
        row("Outside", a, 900000, { createdAt: new Date("2026-10-01") }),
      ]);
      const get = (query = {}) =>
        salesReport({
          query: { from: "2026-11-10", to: "2026-11-10", limit: "1", ...query },
        });
      const data = (await get()).body.data;
      assert.equal(data.summary.orders, 5);
      assert.equal(data.summary.collected, 102000);
      assert.equal(data.summary.refunded, 40000);
      assert.equal(data.summary.completedOrders, 3);
      assert.equal(data.summary.completedSales, 62000);
      assert.equal(data.orders.length, 1);
      assert.equal(data.topProducts.length, 2);
      assert.equal(data.topProducts[0].id, String(b));
      assert.equal(data.topProducts[0].netSales, 45000);
      assert.equal(data.topProducts[0].units, 4);
      assert.equal(data.topProducts[1].netSales, 10000);
      assert.equal(data.trend[0].refunded, 40000);
      assert.deepEqual(
        (await get({ page: "2" })).body.data.topProducts,
        data.topProducts,
      );
      const empty = (await get({ from: "2026-09-01", to: "2026-09-01" })).body
        .data;
      assert.equal(empty.summary.completedOrders, 0);
      assert.deepEqual(empty.topProducts, []);
      const monthly = (await get({ group: "month", paymentStatus: "paid" }))
        .body.data;
      assert.equal(monthly.trend[0].period, "2026-11");
      assert.equal(monthly.summary.orders, 3);

      const premium = new mongoose.Types.ObjectId();
      const budget = new mongoose.Types.ObjectId();
      const legacy = new mongoose.Types.ObjectId();
      await Product.collection.insertMany([
        { _id: premium, category: headphones },
        { _id: budget, category: headphones, deletedAt: new Date() },
      ]);
      await Order.collection.insertMany([
        row("Premium", premium, 100000, {
          refund: { status: "completed", reason: "duplicate_payment", amount: 100000 },
          items: [{ productId: premium, productName: "Premium", quantity: 1, lineTotalPaise: 100000 }],
        }),
        row("Budget", budget, 1000, {
          items: [{ productId: budget, productName: "Budget", quantity: 1, lineTotalPaise: 1000 }],
        }),
        row("Legacy", legacy, 0, {
          items: [{ productId: legacy, productName: "Legacy", quantity: 1, lineTotalPaise: 0 }],
        }),
        row("Cancelled item", a, 90000, {
          orderStatus: "cancelled", items: [{ productId: a, quantity: 9, lineTotalPaise: 90000 }],
        }),
        row("Shipped item", a, 90000, {
          orderStatus: "shipped", items: [{ productId: a, quantity: 9, lineTotalPaise: 90000 }],
        }),
        row("Free units", a, 0, {
          items: [{ productId: a, quantity: 4, lineTotalPaise: 0, cancelledQuantity: 1, returnedQuantity: 2 }],
        }),
      ]);
      const updated = (await get({ page: "99" })).body.data;
      assert.equal(updated.summary.refunded, 40000);
      assert.equal(updated.summary.unitsSold, 10);
      assert.deepEqual(updated.topProducts.map(({ id, units, category }) => [id, units, category]), [
        [String(b), 4, { id: String(headphones), name: "Headphones", parentName: "Electronics" }],
        [String(a), 3, { id: String(chargers), name: "Chargers", parentName: "" }],
        [String(budget), 1, { id: String(headphones), name: "Headphones", parentName: "Electronics" }],
        [String(legacy), 1, { id: null, name: "Uncategorized", parentName: "" }],
        [String(premium), 1, { id: String(headphones), name: "Headphones", parentName: "Electronics" }],
      ]);
      assert.equal(updated.topProducts.at(-1).netSales, 100000);
      assert.equal(updated.orders.length, 1);
      assert.equal(updated.pagination.page, updated.pagination.totalPages);
    } finally {
      if (
        mongoose.connection.name === database &&
        /^northstar_codex_test_[a-f0-9]{32}$/.test(database)
      )
        await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  },
);
