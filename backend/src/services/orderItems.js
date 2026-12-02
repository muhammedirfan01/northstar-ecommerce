import { createError } from "../utils/httpError.js";
import { validateFormFields } from "../utils/formValidation.js";

function allocate(total, weights) {
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (!total || !weightTotal) return weights.map(() => 0);
  let weightSoFar = 0;
  let allocated = 0;
  return weights.map((weight) => {
    weightSoFar += weight;
    const throughCurrent = portion(total, weightSoFar, weightTotal);
    const share = throughCurrent - allocated;
    allocated = throughCurrent;
    return share;
  });
}

function portion(amount, part, whole) {
  return Number(BigInt(amount) * BigInt(part) / BigInt(whole));
}

// Preserve the original prices so later changes to products and discounts cannot alter refunds.
export function allocateOrderItemPrices(order) {
  const offerDiscounts = new Map();
  for (const offer of order.appliedOffers || []) {
    const key = String(offer.productId) + ":" + (offer.variantId || "");
    offerDiscounts.set(key, (offerDiscounts.get(key) || 0) + (offer.discount || 0));
  }
  const lineTotals = order.items.map((item) => item.lineTotalPaise);
  const afterOffers = order.items.map((item) => Math.max(0,
    item.lineTotalPaise - (offerDiscounts.get(String(item.productId) + ":" + (item.variantId || "")) || 0),
  ));
  const merchandise = Math.max(0, (order.subtotal || 0) - (order.discount || 0));
  const net = allocate(merchandise, afterOffers.some(Boolean) ? afterOffers : lineTotals);
  const tax = allocate(order.tax || 0, net);
  return net.map((netMerchandisePaise, i) => ({
    netMerchandisePaise,
    paidLinePaise: netMerchandisePaise + tax[i],
  }));
}

export function availableQuantity(item) {
  return item.quantity - (item.cancelledQuantity || 0) - (item.returnedQuantity || 0);
}

export function availableItems(order) {
  return order.items.flatMap((item, line) => {
    const quantity = availableQuantity(item);
    return quantity > 0 ? [{ line, quantity }] : [];
  });
}

export function parseItemSelection(input) {
  if (input === undefined) return undefined;
  let selection = input;
  if (typeof input === "string") {
    try { selection = JSON.parse(input); }
    catch { throw createError("Choose valid order items.", 400); }
  }
  if (!Array.isArray(selection) || !selection.length || selection.length > 50)
    throw createError("Select at least one order item.", 400);

  const lines = new Set();
  for (const entry of selection) {
    validateFormFields(entry, ["line", "quantity"], "order item selection");
    if (!Number.isSafeInteger(entry.line) || entry.line < 0 ||
        !Number.isSafeInteger(entry.quantity) || entry.quantity < 1 || lines.has(entry.line))
      throw createError("Choose a valid quantity for each order item once.", 400);
    lines.add(entry.line);
  }
  return [...selection].sort((a, b) => a.line - b.line);
}

export function resolveItemSelection(order, selection) {
  const available = availableItems(order);
  const selected = selection ?? available;
  if (!selected.length || selected.some(({ line, quantity }) =>
    !order.items[line] || quantity > availableQuantity(order.items[line])))
    throw createError("An item or quantity is no longer available. Reload the order and try again.", 409);
  return {
    selected,
    all: selected.length === available.length &&
      selected.every((entry, index) => entry.quantity === available[index].quantity && entry.line === available[index].line),
  };
}

export function stockItems(order, items) {
  return items ? items.map(({ line, quantity }) => ({
    productId: order.items[line].productId,
    variantId: order.items[line].variantId,
    quantity,
  })) : order.items;
}

export function applyItemAdjustment(order, selection, field, all) {
  const prices = allocateOrderItemPrices(order);
  let amount = 0;
  for (const { line, quantity } of selection) {
    const item = order.items[line];
    const paidLine = item.paidLinePaise ?? prices[line].paidLinePaise;
    const removed = item.quantity - availableQuantity(item);
    amount += portion(paidLine, removed + quantity, item.quantity)
      - portion(paidLine, removed, item.quantity);
    item[field] = (item[field] || 0) + quantity;
  }
  const previousRefund = order.refund?.status === "completed" && order.refund.reason !== "duplicate_payment"
    ? order.refund.amount || 0 : 0;
  const balance = Math.max(0, order.totalAmount - (order.itemRefundPaise || 0) - previousRefund);
  return all ? balance : Math.min(balance, amount);
}

export function hasItemAdjustments(order) {
  return (order.items || []).some((item) => availableQuantity(item) < item.quantity);
}
