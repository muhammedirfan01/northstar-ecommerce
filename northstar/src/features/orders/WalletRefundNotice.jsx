import { Link } from "react-router";
import { money } from "../../utils/money.js";

export default function WalletRefundNotice({ order }) {
  if (!order) return null;
  const refund = order.refund;
  const itemCredit = Boolean(order.itemRefundPaise) && (
    <div className="purchase-muted-box" role="status">
      <p className="purchase-green">{money(order.itemRefundPaise)} in item refunds added to your wallet.</p>
      <Link className="purchase-button" to="/wallet">Check my wallet</Link>
    </div>
  );
  if (refund?.method === "wallet" && refund.status === "completed") return (
    <div className="purchase-muted-box" role="status">
      <p className="purchase-green">Refunded amount added to wallet. {money(refund.amount)}</p>
      <Link className="purchase-button" to="/wallet">Check my wallet</Link>
    </div>
  );
  if (order.returnRequest?.resolution === "replacement") return itemCredit;
  if (order.paymentStatus === "paid" && ["requested", "accepted"].includes(order.returnRequest?.status)) return (
    <>
      {itemCredit}
      <p className="purchase-muted-box" role="status">{order.returnRequest.status === "accepted" ? "Your return was accepted. Your wallet will be credited for the returned items after they are received and the refund is processed." : "If your return is accepted, your wallet will be credited for the returned items after they are received and the refund is processed."}</p>
    </>
  );
  if (refund?.method === "wallet" && ["pending", "processing", "failed"].includes(refund.status)) return <p className="purchase-muted-box" role="status">{refund.status === "failed" ? "Your wallet refund could not be completed yet. Please contact support." : "Your refund is pending. The amount will be added to your wallet once the refund is processed."}</p>;
  if (order.orderStatus === "cancelled" && ["pending", "failed"].includes(order.paymentStatus) && (!refund?.status || refund.status === "none")) return <p className="purchase-muted-box" role="status">No completed payment is recorded, so no wallet refund is due. If money was deducted, check payment status or contact support.</p>;
  return itemCredit;
}
