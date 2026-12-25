import { useQuery } from "@tanstack/react-query";
import {
  createCouponCampaignsQueryOptions,
  createMemberCouponsQueryOptions,
  type CouponQueryOptions,
} from "./readQueryOptions";
import type {
  CouponCampaignCollection,
  MemberCouponCollection,
} from "../model/coupon";
import { couponReadQueryKeys } from "./queryKeys";

export const useCouponCampaignsReadQuery = (options: CouponQueryOptions) =>
  useQuery<
    CouponCampaignCollection,
    Error,
    CouponCampaignCollection,
    ReturnType<typeof couponReadQueryKeys.couponCampaigns>
  >(createCouponCampaignsQueryOptions(options));

export const useMemberCouponsReadQuery = (options: CouponQueryOptions) =>
  useQuery<
    MemberCouponCollection,
    Error,
    MemberCouponCollection,
    ReturnType<typeof couponReadQueryKeys.memberCoupons>
  >(createMemberCouponsQueryOptions(options));
