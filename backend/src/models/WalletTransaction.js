
import mongoose from "mongoose";

const walletTransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User" },
    orderId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "Order" },
    operation: {
      type: String,
      required: true,
      match: /^(purchase|refund|item-refund:(cancel:[a-zA-Z0-9_-]{16,80}|return:[1-9][0-9]*))$/,
    },
    type: { type: String, enum: ["credit", "debit"], required: true },
    amountPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    balanceAfterPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    description: { type: String, required: true },
  },
  { timestamps: true }
);

walletTransactionSchema.index({ orderId: 1, operation: 1 }, { unique: true });
walletTransactionSchema.index({ userId: 1, createdAt: -1, _id: -1 });

export default mongoose.model("WalletTransaction", walletTransactionSchema);
