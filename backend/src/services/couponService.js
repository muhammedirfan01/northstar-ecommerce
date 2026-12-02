import Coupon from "../models/Coupon.js";

export function couponUsageAvailable() {
  return {
    $or: [
      { usageLimit: null },
      { $expr: { $lt: [{ $ifNull: ["$usedCount", 0] }, "$usageLimit"] } },
    ],
  };
}

export function redeemableCouponFilter(now = new Date()) {
  return {
    deletedAt: null,
    isActive: true,
    startDate: { $lte: now },
    expiryDate: { $gt: now },
    ...couponUsageAvailable(),
  };
}

export function quoteCoupon(coupon, merchandisePaise, now = new Date()) {
  if (!coupon?.isActive || coupon.deletedAt)
    return { status: 400, message: "Invalid coupon" };
  if (now < coupon.startDate || now >= coupon.expiryDate)
    return { status: 400, message: "Coupon expired or not started" };
  if (merchandisePaise < (coupon.minPurchasePaise ?? 0))
    return { status: 400, message: "Minimum purchase amount not reached" };
  if (coupon.usageLimit != null && (coupon.usedCount ?? 0) >= coupon.usageLimit)
    return { status: 409, message: "Coupon usage limit reached" };

  const discount = coupon.discountType === "percentage"
    ? Math.floor(merchandisePaise / 100) * coupon.discountValue
      + Math.floor((merchandisePaise % 100) * coupon.discountValue / 100)
    : coupon.discountValue;
  const discountPaise = Math.min(discount, coupon.maxDiscountPaise ?? Infinity, merchandisePaise);
  if (!Number.isSafeInteger(discountPaise) || discountPaise <= 0)
    return { status: 400, message: "This coupon does not discount the current items." };
  return { discountPaise };
}

export async function listCheckoutCoupons(merchandisePaise) {
  const now = new Date();
  const coupons = await Coupon.find(redeemableCouponFilter(now))
    .sort({ expiryDate: 1, code: 1 }).lean();

  return coupons.flatMap((coupon) => {
    const { discountPaise } = quoteCoupon(coupon, merchandisePaise, now);
    if (!discountPaise) return [];
    return [{
      code: coupon.code,
      minPurchasePaise: coupon.minPurchasePaise ?? 0,
      discountPaise,
      expiryDate: coupon.expiryDate,
    }];
  }).sort((a, b) => b.discountPaise - a.discountPaise);
}
