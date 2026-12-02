export function canStartFollowup(order) {
  const request = order?.returnRequest;
  if (order?.orderStatus !== "delivered" || order.paymentStatus !== "paid" || !hasItems(order)) return false;
  if (request?.status === "completed")
    return request.resolution === "replacement" ? request.replacementStatus === "delivered" : Boolean(request.items?.length);
  return ["cancelled", "rejected"].includes(request?.status) &&
    (!request.replacementReservedAt || Boolean(request.items?.length && request.replacementReleasedAt));
}
export function requestedOrderItems(order) {
  const selection = order.returnRequest?.items;
  return selection?.length
    ? selection.map(({ line, quantity }) => ({ ...order.items[line], quantity }))
    : order.items;
}

export function remainingQuantity(item) {
  return Math.max(0, item.quantity - (item.cancelledQuantity || 0) - (item.returnedQuantity || 0));
}

function hasItems(order) {
  return !order.items || order.items.some((item) => remainingQuantity(item) > 0);
}

export function canRequestService(order) {
  return order?.orderStatus === "delivered" && hasItems(order) &&
    (!order.paymentStatus || order.paymentStatus === "paid") &&
    (!order.returnRequest?.status || order.returnRequest.status === "none" || canStartFollowup(order));
}
export function canCancelRequest(order) { const request = order?.returnRequest; return order?.orderStatus === "delivered" && (["requested", "accepted"].includes(request?.status) || (request?.resolution === "replacement" && request.status === "completed" && request.replacementStatus === "ready_to_ship")); }
