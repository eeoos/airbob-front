import { onlineManager, QueryObserver } from "@tanstack/react-query";
import type { Mocked } from "vitest";
import { createQueryClient } from "../../../../platform/query/createQueryClient";
import type { AuthenticatedSessionScope } from "../../../../platform/session/sessionScope";
import type { SessionQueryScope } from "../../../../platform/query/sessionScope";
import { testSessionRuntimeLeaseId } from "../../../../test/sessionFixtures";
import type { AccommodationDetail } from "../model/accommodationDetail";
import type { AccommodationAvailability } from "../model/accommodationAvailability";
import type { AccommodationAvailabilityApiPort } from "../ports/accommodationAvailabilityApiPort";
import type { AccommodationDetailApiPort } from "../ports/accommodationDetailApiPort";
import type { AccommodationCouponApiPort } from "../ports/couponApiPort";
import {
  createAccommodationDetailQueryOptions,
  createAccommodationAvailabilityQueryOptions,
  createCouponCampaignsQueryOptions,
  createMemberCouponsQueryOptions,
} from "./readQueryOptions";

const authenticatedScope = {
  subject: "subject:member_7",
  epoch: 4,
  runtimeLeaseId: testSessionRuntimeLeaseId,
} as AuthenticatedSessionScope;

const anonymousScope: SessionQueryScope = { subject: null, epoch: 2 };

const detail = (id: number): AccommodationDetail => ({
  id,
  name: `stay-${id}`,
  description: "description",
  type: "HOUSE",
  basePrice: 120000,
  currency: "KRW",
  checkInTime: "15:00",
  checkOutTime: "11:00",
  timeZoneId: "Asia/Seoul",
  isInWishlist: false,
  addressSummary: {
    country: "대한민국",
    state: null,
    city: "서울",
    district: null,
  },
  coordinate: { latitude: 37.5, longitude: 127.0 },
  host: { nickname: "host", thumbnailImageUrl: null },
  policy: { maxOccupancy: 4, infantOccupancy: 1, petOccupancy: 0 },
  amenities: [],
  images: [],
  reviewSummary: { totalCount: 0, averageRating: 0 },
});

const availability = (accommodationId: number): AccommodationAvailability => ({
  accommodationId,
  bookingWindowStartInclusive: "2026-07-10",
  bookingWindowEndExclusive: "2027-07-10",
  unavailableRanges: [],
});

describe("accommodation read query contracts", () => {
  const detailApi: Mocked<AccommodationDetailApiPort> = {
    getDetail: vi.fn(),
  };
  const availabilityApi: Mocked<AccommodationAvailabilityApiPort> = {
    getAvailability: vi.fn(),
  };
  const couponApi: Mocked<AccommodationCouponApiPort> = {
    getCampaigns: vi.fn(),
    getMyCoupons: vi.fn(),
    getIssueStatus: vi.fn(),
    issue: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes detail reads, exposes matching meta, and forwards cancellation", async () => {
    const signal = new AbortController().signal;
    const options = createAccommodationDetailQueryOptions(
      { scope: anonymousScope, accommodationId: 31 },
      detailApi,
    );
    detailApi.getDetail.mockResolvedValue(detail(31));

    await options.queryFn({ signal });

    expect(options.queryKey).toEqual([
      "accommodation",
      "detail",
      31,
      { session: { subject: null, epoch: 2 } },
    ]);
    expect(options.meta).toEqual({ session: anonymousScope });
    expect(detailApi.getDetail).toHaveBeenCalledWith(31, { signal });
    expect(options.retry).toBe(false);
    expect(options.throwOnError).toBe(false);
  });

  it("disables missing resources without inventing an anonymous DTO", () => {
    const options = createAccommodationDetailQueryOptions(
      { scope: anonymousScope, accommodationId: null },
      detailApi,
    );

    expect(options.enabled).toBe(false);
    expect(options.queryKey).toEqual([
      "accommodation",
      "detail",
      null,
      { session: { subject: null, epoch: 2 } },
    ]);
    expect(() =>
      options.queryFn({ signal: new AbortController().signal }),
    ).toThrow("accommodationId is required");
    expect(detailApi.getDetail).not.toHaveBeenCalled();
  });

  it("suppresses a stale resource that does not match the active route id", () => {
    const options = createAccommodationDetailQueryOptions(
      { scope: authenticatedScope, accommodationId: 31 },
      detailApi,
    );

    expect(options.select(detail(31))).toEqual(detail(31));
    expect(options.select(detail(99))).toBeNull();
  });

  it("normalizes anonymous wishlist membership without changing authenticated resources", () => {
    const anonymousOptions = createAccommodationDetailQueryOptions(
      { scope: anonymousScope, accommodationId: 31 },
      detailApi,
    );
    const authenticatedOptions = createAccommodationDetailQueryOptions(
      { scope: authenticatedScope, accommodationId: 31 },
      detailApi,
    );
    const serverMarkedResource = {
      ...detail(31),
      isInWishlist: true,
    };

    expect(anonymousOptions.select(serverMarkedResource)).toEqual({
      ...serverMarkedResource,
      isInWishlist: false,
    });
    expect(authenticatedOptions.select(serverMarkedResource)).toBe(
      serverMarkedResource,
    );
  });

  it("scopes availability independently, binds identity, and forwards cancellation", async () => {
    const signal = new AbortController().signal;
    const options = createAccommodationAvailabilityQueryOptions(
      { scope: anonymousScope, accommodationId: 31 },
      availabilityApi,
    );
    availabilityApi.getAvailability.mockResolvedValue(availability(31));

    await options.queryFn({ signal });

    expect(options.queryKey).toEqual([
      "accommodation",
      "availability",
      31,
      { session: { subject: null, epoch: 2 } },
    ]);
    expect(options.meta).toEqual({ session: anonymousScope });
    expect(availabilityApi.getAvailability).toHaveBeenCalledWith(31, {
      signal,
    });
    expect(options.select(availability(31))).toEqual(availability(31));
    expect(options.select(availability(99))).toBeNull();
    expect(options.retry).toBe(false);
    expect(options.throwOnError).toBe(false);
  });

  it("keeps a missing availability resource network-inert", () => {
    const options = createAccommodationAvailabilityQueryOptions(
      { scope: anonymousScope, accommodationId: null },
      availabilityApi,
    );

    expect(options.enabled).toBe(false);
    expect(() =>
      options.queryFn({ signal: new AbortController().signal }),
    ).toThrow("accommodationId is required");
    expect(availabilityApi.getAvailability).not.toHaveBeenCalled();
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
    ["error", "success", 2, 1],
    ["success", "error", 1, 2],
  ] as const)(
    "refetches only the failed list on reconnect (campaigns %s, member coupons %s)",
    async (campaignStatus, memberStatus, campaignReads, memberReads) => {
      const wasOnline = onlineManager.isOnline();
      const client = createQueryClient();
      const options = { scope: authenticatedScope };
      const campaigns = new QueryObserver(
        client,
        createCouponCampaignsQueryOptions(options, couponApi),
      );
      const memberCoupons = new QueryObserver(
        client,
        createMemberCouponsQueryOptions(options, couponApi),
      );
      couponApi.getCampaigns.mockResolvedValue({ coupons: [] });
      couponApi.getMyCoupons.mockResolvedValue({ coupons: [] });
      if (campaignStatus === "error")
        couponApi.getCampaigns.mockRejectedValueOnce(new Error("offline"));
      if (memberStatus === "error")
        couponApi.getMyCoupons.mockRejectedValueOnce(new Error("offline"));

      try {
        onlineManager.setOnline(true);
        client.mount();
        campaigns.subscribe(() => undefined);
        memberCoupons.subscribe(() => undefined);
        await vi.waitFor(() => {
          expect(campaigns.getCurrentResult().status).toBe(campaignStatus);
          expect(memberCoupons.getCurrentResult().status).toBe(memberStatus);
        });
        expect(couponApi.getCampaigns).toHaveBeenCalledTimes(1);
        expect(couponApi.getMyCoupons).toHaveBeenCalledTimes(1);

        onlineManager.setOnline(false);
        onlineManager.setOnline(true);
        await vi.waitFor(() => {
          expect(campaigns.getCurrentResult().status).toBe("success");
          expect(memberCoupons.getCurrentResult().status).toBe("success");
        });
        expect(couponApi.getCampaigns).toHaveBeenCalledTimes(campaignReads);
        expect(couponApi.getMyCoupons).toHaveBeenCalledTimes(memberReads);
      } finally {
        campaigns.destroy();
        memberCoupons.destroy();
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

  it("preserves explicit disabled policies without changing semantic keys", () => {
    const detailOptions = createAccommodationDetailQueryOptions(
      { scope: anonymousScope, accommodationId: 31, enabled: false },
      detailApi,
    );
    const couponOptions = createCouponCampaignsQueryOptions(
      { scope: authenticatedScope, enabled: false },
      couponApi,
    );
    const availabilityOptions = createAccommodationAvailabilityQueryOptions(
      { scope: anonymousScope, accommodationId: 31, enabled: false },
      availabilityApi,
    );

    expect(detailOptions.enabled).toBe(false);
    expect(availabilityOptions.enabled).toBe(false);
    expect(couponOptions.enabled).toBe(false);
    expect(detailOptions.queryKey[2]).toBe(31);
    expect(couponOptions.queryKey[2]).toBe("campaigns");
  });
});
