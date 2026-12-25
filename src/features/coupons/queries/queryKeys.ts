import {
  createSessionQueryMeta,
  type SessionQueryScope,
} from "../../../platform/query/sessionScope";

const couponsRoot = ["accommodation", "coupons"] as const;

export const couponReadQueryKeys = {
  couponCampaigns: (scope: SessionQueryScope) =>
    [...couponsRoot, "campaigns", createSessionQueryMeta(scope)] as const,
  memberCoupons: (scope: SessionQueryScope) =>
    [...couponsRoot, "owned", createSessionQueryMeta(scope)] as const,
};
