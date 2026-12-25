import { walletPageSize } from "../model/coupon";
import type { CouponApiPort } from "../ports/couponApiPort";
import type {
  CouponCollectionWire,
  MemberCouponCollectionWire,
  WalletPageWire,
} from "./contracts";
import {
  toCouponCollection,
  toMemberCouponCollection,
  toWalletPage,
} from "./mappers";
import type { CouponApiTransport } from "./transport";

export const createCouponApi = (
  transport: CouponApiTransport,
): CouponApiPort => ({
  async getCampaigns(options) {
    const wire = await transport.request<CouponCollectionWire>({
      method: "GET",
      path: "/coupons",
      signal: options?.signal,
    });

    return toCouponCollection(wire);
  },

  async getMyCoupons(options) {
    const wire = await transport.request<MemberCouponCollectionWire>({
      method: "GET",
      path: "/members/me/coupons",
      signal: options?.signal,
    });
    return toMemberCouponCollection(wire);
  },

  async getWalletPage(filterType, { cursor, signal } = {}) {
    const wire = await transport.request<WalletPageWire>({
      method: "GET",
      path: "/members/me/coupons",
      params: {
        filterType,
        size: walletPageSize,
        ...(cursor !== undefined && { cursor }),
      },
      signal,
    });
    return toWalletPage(wire, filterType, cursor);
  },

  async issue(couponId, options) {
    await transport.requestNullable<never>({
      method: "POST",
      path: `/coupons/${couponId}/issue`,
      signal: options?.signal,
    });
  },

  async getIssueStatus(couponId, options) {
    const { status } = await transport.request<{ status: unknown }>({
      method: "GET",
      path: `/coupons/${couponId}/issue`,
      signal: options?.signal,
    });
    if (status !== "SAVED" && status !== "SAVING" && status !== "NOT_ISSUED")
      throw new Error("Coupon issue status is invalid.");
    return status;
  },
});
