import type {
  CouponCampaignCollection,
  MemberCouponCollection,
  CouponApiRequestOptions,
  CouponIssueStatus,
} from "../model/coupon";

export interface CouponApiPort {
  getCampaigns(
    options?: CouponApiRequestOptions,
  ): Promise<CouponCampaignCollection>;
  getMyCoupons(
    options?: CouponApiRequestOptions,
  ): Promise<MemberCouponCollection>;
  issue(couponId: number, options?: CouponApiRequestOptions): Promise<void>;
  getIssueStatus(
    couponId: number,
    options?: CouponApiRequestOptions,
  ): Promise<CouponIssueStatus>;
}
