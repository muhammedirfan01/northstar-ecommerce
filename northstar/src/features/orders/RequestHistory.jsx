import { orderDate, titleCase } from "./purchaseData.js";
import { RequestedItems } from "./OrderItemSelection.jsx";
import { money } from "../../utils/money.js";

export function ItemCancellationHistory({ order }) {
  if (!order.itemCancellations?.length) return null;
  return (
    <details className="purchase-panel purchase-order-history">
      <summary>Item cancellations</summary>
      <ol>
        {order.itemCancellations.map((entry, index) => (
          <li key={index}>
            <span>{orderDate(entry.at)}</span>
            <RequestedItems order={order} selection={entry.items} />
            {entry.reason && <p>{entry.reason}</p>}
            {entry.refundPaise > 0 && <p>{money(entry.refundPaise)} credited to wallet.</p>}
          </li>
        ))}
      </ol>
    </details>
  );
}
export default function RequestHistory({ order }) {
  if (!order.returnHistory?.length) return null;
  return (
    <details className="purchase-panel">
      <summary>Previous return and replacement requests</summary>
      <ol>
        {order.returnHistory.map((request, index) => (
          <li key={request.reference || index}>
            {request.reference} ·{" "}
            {request.resolution === "replacement" ? "Replacement" : "Return"} ·{" "}
            {titleCase(
              request.replacementStatus === "delivered"
                ? "delivered"
                : request.status,
            )}
            <RequestedItems order={order} selection={request.items} />
            <p>{request.reason}</p>
            <small>{orderDate(request.requestedAt)}</small>
          </li>
        ))}
      </ol>
    </details>
  );
}
