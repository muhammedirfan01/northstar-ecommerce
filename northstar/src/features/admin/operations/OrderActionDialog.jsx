import { useRef, useState } from "react";
import { OrderItemSelection } from "../../orders/OrderItemSelection.jsx";
import { API } from "./data.js";
import { Modal } from "./shared.jsx";
export default function OrderActionDialog({ order, action, close, saved }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reason, setReason] = useState(""),
    [received, setReceived] = useState(false);
  const [scope, setScope] = useState("order");
  const [selection, setSelection] = useState([]);
  const cancellationAttempt = useRef(null);
  const selectedOnly = action === "cancel" && scope === "items";
  async function submit(event) {
    event.preventDefault();
    if (busy || (action === "paid" && !received) || (selectedOnly && !selection.length)) return;
    setBusy(true);
    setError("");
    try {
      const body = action === "paid" ? {} : { reason: reason.trim() };
      if (selectedOnly) {
        const fingerprint = JSON.stringify([body.reason, selection]);
        if (cancellationAttempt.current?.fingerprint !== fingerprint)
          cancellationAttempt.current = { fingerprint, requestId: crypto.randomUUID() };
        body.items = selection;
        body.requestId = cancellationAttempt.current.requestId;
      }
      const { data } = await API.post(
        `/admin/orders/${order.id}/${action === "paid" ? "mark-paid" : "cancel"}`,
        body,
      );
      saved(data.data.order);
    } catch (failure) {
      setError(
        failure.response?.data?.message || "The order could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={action === "paid" ? "Mark as paid" : "Cancel order"}
      subtitle={order.orderId}
      close={() => {
        if (!busy) close();
      }}
    >
      <form className="ops-modal-body" onSubmit={submit}>
        {action === "paid" ? (
          <label className="business-check">
            <input
              type="checkbox"
              checked={received}
              disabled={busy}
              onChange={(event) => setReceived(event.target.checked)}
            />
            I confirm that payment has been received for this cash order.
          </label>
        ) : (
          <>
            <label>
              Cancel
              <select value={scope} onChange={(event) => setScope(event.target.value)} disabled={busy}>
                <option value="order">Entire order</option>
                <option value="items">Selected items</option>
              </select>
            </label>
            {selectedOnly && <OrderItemSelection items={order.items} selection={selection}
              onChange={setSelection} disabled={busy} action="cancel" />}
            {selectedOnly && order.paymentStatus === "paid" && <p>Refunds for selected items go to the customer’s Northstar Wallet.</p>}
            <label>
              Cancellation reason (optional)
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={300}
                disabled={busy}
              />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="ops-error">
            {error}
          </p>
        )}
        <footer className="ops-modal-actions">
          <button
            type="button"
            className="cm-button"
            disabled={busy}
            onClick={close}
          >
            Keep order
          </button>
          <button
            className="catalog-primary"
            disabled={busy || (action === "paid" && !received) || (selectedOnly && !selection.length)}
          >
            {busy
              ? "Saving…"
              : action === "paid"
                ? "Confirm payment received"
                : selectedOnly ? "Cancel selected items" : "Confirm cancellation"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
