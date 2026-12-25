import { isCanonicalCalendarLocalDate } from "../../../shared/lib/calendarLocalDate";
import { walletPageSize } from "../model/coupon";
import type {
  CouponCampaign,
  CouponCampaignCollection,
  MemberCoupon,
  MemberCouponCollection,
  WalletFilter,
  WalletPage,
} from "../model/coupon";
import type {
  CouponCollectionWire,
  CouponWire,
  MemberCouponWire,
  MemberCouponCollectionWire,
  WalletPageWire,
} from "./contracts";

const couponInstant = (value: string): string => {
  if (
    typeof value !== "string" ||
    !isCanonicalCalendarLocalDate(value.slice(0, 10)) ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  )
    throw new TypeError("Coupon period is invalid.");
  return value;
};

const toCoupon = (wire: CouponWire): CouponCampaign => {
  if (!["UPCOMING", "OPEN", "SOLD_OUT"].includes(wire.issuance_status)) {
    throw new TypeError("Coupon issuance status is invalid.");
  }
  return {
    kind: "campaign",
    id: wire.id,
    name: wire.name,
    description: wire.description,
    discountType: wire.discount_type,
    discountValue: wire.discount_value,
    minPaymentPrice: wire.min_payment_price,
    maxDiscountAmount: wire.max_discount_amount,
    issueStartAt: couponInstant(wire.issue_start_at),
    issueEndAt: couponInstant(wire.issue_end_at),
    usableFrom: couponInstant(wire.usable_from),
    usableUntil: couponInstant(wire.usable_until),
    issuanceStatus: wire.issuance_status,
    totalQuantity: wire.total_quantity,
  };
};

export const toCouponCollection = (
  wire: CouponCollectionWire,
): CouponCampaignCollection => ({
  coupons: wire.infos.map(toCoupon),
});

const toMemberCoupon = (wire: MemberCouponWire): MemberCoupon => {
  if (!["UPCOMING", "AVAILABLE", "USED", "EXPIRED"].includes(wire.status)) {
    throw new TypeError("Member coupon status is invalid.");
  }
  return {
    kind: "owned",
    id: wire.coupon_id,
    name: wire.name,
    description: wire.description,
    discountType: wire.discount_type,
    discountValue: wire.discount_value,
    minPaymentPrice: wire.min_payment_price,
    maxDiscountAmount: wire.max_discount_amount,
    usableFrom: couponInstant(wire.usable_from),
    usableUntil: couponInstant(wire.usable_until),
    status: wire.status,
  };
};

export const toMemberCouponCollection = (
  wire: MemberCouponCollectionWire,
): MemberCouponCollection => ({
  coupons: wire.infos.map(toMemberCoupon),
});

export const toWalletPage = (
  wire: WalletPageWire,
  filter: WalletFilter,
  cursor?: string,
): WalletPage => {
  const { coupons } = toMemberCouponCollection(wire);
  for (const coupon of coupons) {
    const current =
      coupon.status === "AVAILABLE" || coupon.status === "UPCOMING";
    if (
      current !== (filter === "CURRENT") ||
      Date.parse(coupon.usableFrom) >= Date.parse(coupon.usableUntil)
    ) {
      throw new TypeError("Coupon does not match the wallet filter or period.");
    }
  }
  const {
    has_next: hasNext,
    next_cursor: nextCursor,
    current_size: size,
  } = wire.page_info;
  if (
    size !== coupons.length ||
    size > walletPageSize ||
    typeof hasNext !== "boolean" ||
    (hasNext
      ? size === 0 ||
        typeof nextCursor !== "string" ||
        !nextCursor.trim() ||
        nextCursor === cursor
      : nextCursor !== null)
  ) {
    throw new TypeError("Wallet pagination is invalid.");
  }
  return { coupons, nextCursor };
};
