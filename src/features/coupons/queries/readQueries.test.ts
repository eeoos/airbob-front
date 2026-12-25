import { onlineManager, QueryObserver } from "@tanstack/react-query";
import type { Mocked } from "vitest";
import { createQueryClient } from "../../../platform/query/createQueryClient";
import type { AuthenticatedSessionScope } from "../../../platform/session/sessionScope";
import type { SessionQueryScope } from "../../../platform/query/sessionScope";
import { testSessionRuntimeLeaseId } from "../../../test/sessionFixtures";
import type { CouponApiPort } from "../ports/couponApiPort";
import {
  createCouponCampaignsQueryOptions,
  createMemberCouponsQueryOptions,
} from "./readQueryOptions";

const authenticatedScope = {
  subject: "subject:member_7",
  epoch: 4,
  runtimeLeaseId: testSessionRuntimeLeaseId,
} as AuthenticatedSessionScope;

const anonymousScope: SessionQueryScope = { subject: null, epoch: 2 };

describe("coupon read query contracts", () => {
  const couponApi: Mocked<CouponApiPort> = {
    getCampaigns: vi.fn(),
    getMyCoupons: vi.fn(),
    getWalletPage: vi.fn(),
    getIssueStatus: vi.fn(),
    issue: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes authenticated coupon reads and forwards cancellation", async () => {
    const signal = new AbortController().signal;
    const options = createCouponCampaignsQueryOptions(
      { scope: authenticatedScope },
      couponApi,
    );
    couponApi.getCampaigns.mockResolvedValue({ coupons: [] });

    await options.queryFn({ signal });

    expect(options.queryKey).toEqual([
      "accommodation",
      "coupons",
      "campaigns",
      {
        session: {
          subject: authenticatedScope.subject,
          epoch: authenticatedScope.epoch,
        },
      },
    ]);
    expect(options.meta).toEqual({
      session: {
        epoch: authenticatedScope.epoch,
        subject: authenticatedScope.subject,
      },
    });
    expect(couponApi.getCampaigns).toHaveBeenCalledWith({ signal });
    expect(options.retry).toBe(false);
    expect(options.throwOnError).toBe(false);
  });

  it.each([
    ["error", 2],
    ["success", 1],
  ] as const)(
    "refetches campaigns on reconnect only after a failed read (initial %s)",
    async (initialStatus, expectedReads) => {
      const wasOnline = onlineManager.isOnline();
      const client = createQueryClient();
      const onOnline = vi.spyOn(client.getQueryCache(), "onOnline");
      const observer = new QueryObserver(
        client,
        createCouponCampaignsQueryOptions(
          { scope: authenticatedScope },
          couponApi,
        ),
      );
      couponApi.getCampaigns.mockResolvedValue({ coupons: [] });
      if (initialStatus === "error")
        couponApi.getCampaigns.mockRejectedValueOnce(new Error("offline"));

      try {
        onlineManager.setOnline(true);
        client.mount();
        observer.subscribe(() => undefined);
        await vi.waitFor(() =>
          expect(observer.getCurrentResult().status).toBe(initialStatus),
        );
        expect(couponApi.getCampaigns).toHaveBeenCalledTimes(1);

        onlineManager.setOnline(false);
        onlineManager.setOnline(true);
        await vi.waitFor(() => {
          expect(onOnline).toHaveBeenCalledOnce();
          expect(observer.getCurrentResult().status).toBe("success");
        });
        expect(couponApi.getCampaigns).toHaveBeenCalledTimes(expectedReads);
      } finally {
        observer.destroy();
        client.unmount();
        client.clear();
        onlineManager.setOnline(wasOnline);
      }
    },
  );

  it("keeps the unconditional coupon hook network-inert while anonymous", () => {
    const options = createCouponCampaignsQueryOptions(
      { scope: anonymousScope },
      couponApi,
    );

    expect(options.enabled).toBe(false);
    expect(options.queryKey).toEqual([
      "accommodation",
      "coupons",
      "campaigns",
      { session: { subject: null, epoch: 2 } },
    ]);
    expect(options.meta).toEqual({ session: anonymousScope });
    expect(couponApi.getCampaigns).not.toHaveBeenCalled();
  });

  it("keeps member coupons separate from campaign data and isolates identities", async () => {
    const options = createMemberCouponsQueryOptions(
      { scope: authenticatedScope },
      couponApi,
    );
    const signal = new AbortController().signal;
    couponApi.getMyCoupons.mockResolvedValue({ coupons: [] });
    await options.queryFn({ signal });
    expect(couponApi.getMyCoupons).toHaveBeenCalledWith({ signal });
    expect(options.queryKey).not.toEqual(
      createCouponCampaignsQueryOptions(
        { scope: authenticatedScope },
        couponApi,
      ).queryKey,
    );
    expect(options.queryKey[2]).toBe("owned");
    expect(options.meta).toEqual({
      session: {
        subject: authenticatedScope.subject,
        epoch: authenticatedScope.epoch,
      },
    });
    expect(options.staleTime).toBe(0);
    expect(options.refetchOnMount).toBe("always");
    expect(
      createMemberCouponsQueryOptions({ scope: anonymousScope }, couponApi)
        .enabled,
    ).toBe(false);
    expect(
      createMemberCouponsQueryOptions(
        {
          scope: { ...authenticatedScope, epoch: authenticatedScope.epoch + 1 },
        },
        couponApi,
      ).queryKey,
    ).not.toEqual(options.queryKey);
  });

  it("preserves the campaign key when explicitly disabled", () => {
    const couponOptions = createCouponCampaignsQueryOptions(
      { scope: authenticatedScope, enabled: false },
      couponApi,
    );
    expect(couponOptions.enabled).toBe(false);
    expect(couponOptions.queryKey[2]).toBe("campaigns");
  });
});
