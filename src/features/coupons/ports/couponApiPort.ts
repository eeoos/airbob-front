import type {
  CouponCampaignCollection,
  MemberCouponCollection,
  CouponApiRequestOptions,
  CouponIssueStatus,
  WalletFilter,
  WalletPage,
} from "../model/coupon";

export interface CouponApiPort {
  getCampaigns(
    options?: CouponApiRequestOptions,
  ): Promise<CouponCampaignCollection>;
  getMyCoupons(
    options?: CouponApiRequestOptions,
  ): Promise<MemberCouponCollection>;
  getWalletPage(
    filter: WalletFilter,
    options?: CouponApiRequestOptions & { readonly cursor?: string },
  ): Promise<WalletPage>;
  issue(couponId: number, options?: CouponApiRequestOptions): Promise<void>;
  getIssueStatus(
    couponId: number,
    options?: CouponApiRequestOptions,
  ): Promise<CouponIssueStatus>;
}
