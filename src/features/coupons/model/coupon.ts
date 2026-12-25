type CouponDiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

interface CouponDiscount {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly discountType: CouponDiscountType;
  readonly discountValue: number;
  readonly minPaymentPrice: number | null;
  readonly maxDiscountAmount: number | null;
  readonly usableFrom: string;
  readonly usableUntil: string;
}

export interface CouponCampaign extends CouponDiscount {
  readonly kind: "campaign";
  readonly issueStartAt: string;
  readonly issueEndAt: string;
  readonly issuanceStatus: "UPCOMING" | "OPEN" | "SOLD_OUT";
  readonly totalQuantity: number | null;
}

export interface MemberCoupon extends CouponDiscount {
  readonly kind: "owned";
  readonly status: "UPCOMING" | "AVAILABLE" | "USED" | "EXPIRED";
}

export type Coupon = CouponCampaign | MemberCoupon;

export interface CouponCampaignCollection {
  readonly coupons: readonly CouponCampaign[];
}

export interface MemberCouponCollection {
  readonly coupons: readonly MemberCoupon[];
}

export const walletPageSize = 20;
export type WalletFilter = "CURRENT" | "HISTORY";

export interface WalletPage extends MemberCouponCollection {
  readonly nextCursor: string | null;
}

export type CouponIssueResult = "saved" | "received";
export type CouponIssueStatus = "SAVED" | "SAVING" | "NOT_ISSUED";

export interface CouponApiRequestOptions {
  readonly signal?: AbortSignal;
}
