import type { Query } from "@tanstack/react-query";
import {
  createSessionQueryMeta,
  type SessionQueryScope,
} from "../../../platform/query/sessionScope";
import { couponApi as defaultCouponApi } from "../api/couponApi";
import type { CouponApiPort } from "../ports/couponApiPort";
import { couponReadQueryKeys } from "./queryKeys";

export interface CouponQueryOptions {
  readonly scope: SessionQueryScope;
  readonly enabled?: boolean;
}

export const createCouponCampaignsQueryOptions = (
  { scope, enabled = true }: CouponQueryOptions,
  api: CouponApiPort = defaultCouponApi,
) => ({
  queryKey: couponReadQueryKeys.couponCampaigns(scope),
  queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
    api.getCampaigns({ signal }),
  enabled: enabled && scope.subject !== null,
  meta: createSessionQueryMeta(scope),
  refetchOnReconnect: (query: Pick<Query, "state">) =>
    query.state.status === "error",
  retry: false as const,
  throwOnError: false as const,
});

export const createMemberCouponsQueryOptions = (
  { scope, enabled = true }: CouponQueryOptions,
  api: CouponApiPort = defaultCouponApi,
) => ({
  queryKey: couponReadQueryKeys.memberCoupons(scope),
  queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
    api.getMyCoupons({ signal }),
  enabled: enabled && scope.subject !== null,
  meta: createSessionQueryMeta(scope),
  staleTime: 0,
  refetchOnMount: "always" as const,
  retry: false as const,
  throwOnError: false as const,
});
