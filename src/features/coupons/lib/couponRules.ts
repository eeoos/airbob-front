import type { Coupon, CouponCampaign, MemberCoupon } from "../model/coupon";

export const mergeCoupons = (
  campaigns: readonly CouponCampaign[],
  owned: readonly MemberCoupon[],
): readonly Coupon[] => {
  const ownedIds = new Set(owned.map((coupon) => coupon.id));
  return [...owned, ...campaigns.filter((coupon) => !ownedIds.has(coupon.id))];
};

export const isCouponApplicable = (
  coupon: Coupon,
  amount: number,
): coupon is MemberCoupon =>
  coupon.kind === "owned" &&
  coupon.status === "AVAILABLE" &&
  calculateCouponDiscount(coupon, amount) > 0;

export const calculateCouponDiscount = (
  coupon: Coupon,
  amount: number,
): number => {
  if (coupon.minPaymentPrice !== null && amount < coupon.minPaymentPrice) {
    return 0;
  }

  const discount =
    coupon.discountType === "PERCENTAGE"
      ? Math.floor((amount * coupon.discountValue) / 100)
      : coupon.discountValue;
  const capped =
    coupon.discountType === "PERCENTAGE" && coupon.maxDiscountAmount !== null
      ? Math.min(discount, coupon.maxDiscountAmount)
      : discount;

  return Math.min(Math.max(capped, 0), Math.max(amount, 0));
};

export const formatCouponDiscount = (coupon: Coupon): string =>
  coupon.discountType === "PERCENTAGE"
    ? `${coupon.discountValue}% 할인`
    : `${coupon.discountValue.toLocaleString()}원 할인`;
