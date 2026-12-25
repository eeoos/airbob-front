import type { CouponCollectionWire } from "./contracts";
import { createCouponApi } from "./couponApiFactory";
import type { CouponApiTransport } from "./transport";
import campaignsContract from "./__fixtures__/coupon-campaigns.json";
import issueContract from "./__fixtures__/coupon-issue-status.json";
import ownedContract from "./__fixtures__/member-coupons.json";

const couponWire: CouponCollectionWire = {
  infos: [
    {
      id: 3,
      name: "만원 쿠폰",
      description: null,
      discount_type: "FIXED_AMOUNT",
      discount_value: 10000,
      min_payment_price: null,
      max_discount_amount: null,
      issue_start_at: "2025-12-31T15:00:00Z",
      issue_end_at: "2026-12-30T15:00:00Z",
      usable_from: "2025-12-31T15:00:00Z",
      usable_until: "2026-12-30T15:00:00Z",
      issuance_status: "OPEN",
      total_quantity: null,
    },
  ],
};

describe("coupon API adapter", () => {
  it.each([
    "2026-09-08T13:00:00",
    "2026-02-30T13:00:00Z",
    "2026-09-08T24:00:00Z",
    "2026-09-08T13:00:00+99:00",
  ])("rejects ambiguous or invalid coupon instants: %s", async (value) => {
    const request = vi.fn().mockResolvedValue({
      infos: [{ ...couponWire.infos[0], issue_start_at: value }],
    });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    await expect(api.getCampaigns()).rejects.toThrow(
      "Coupon period is invalid.",
    );
  });

  it("preserves explicit offsets and fractional seconds at the API boundary", async () => {
    const value = "2027-01-01T00:30:00.123456+09:00";
    const request = vi.fn().mockResolvedValue({
      infos: [{ ...ownedContract.infos[0], usable_from: value }],
    });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    expect((await api.getMyCoupons()).coupons).toEqual([
      expect.objectContaining({ usableFrom: value }),
    ]);
  });

  it("consumes the backend campaign JSON without confusing issuance and usage periods", async () => {
    const request = vi.fn().mockResolvedValue(campaignsContract);
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    const { coupons } = await api.getCampaigns();
    expect(coupons.map((coupon) => coupon.issuanceStatus)).toEqual([
      "UPCOMING",
      "OPEN",
      "SOLD_OUT",
    ]);
    expect(coupons[0]).toMatchObject({
      kind: "campaign",
      issueStartAt: "2026-09-08T04:00:00Z",
      usableFrom: "2026-09-07T03:00:00Z",
    });
  });

  it("reads only the unfiltered first page with server use statuses and coupon IDs", async () => {
    const request = vi.fn().mockResolvedValue({
      ...ownedContract,
      page_info: {
        ...ownedContract.page_info,
        has_next: true,
        next_cursor: "next",
      },
    });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    const signal = new AbortController().signal;
    const { coupons } = await api.getMyCoupons({ signal });
    expect(coupons.map((coupon) => [coupon.id, coupon.status])).toEqual([
      [12, "AVAILABLE"],
      [13, "UPCOMING"],
      [14, "USED"],
      [15, "EXPIRED"],
      [16, "AVAILABLE"],
    ]);
    expect(coupons.every((coupon) => coupon.kind === "owned")).toBe(true);
    expect(request).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/members/me/coupons",
      signal,
    });
  });

  it("rejects an unknown member status instead of allowing an invalid coupon", async () => {
    const request = vi.fn().mockResolvedValue({
      infos: [{ ...ownedContract.infos[0], status: "UNKNOWN" }],
    });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    await expect(api.getMyCoupons()).rejects.toThrow(
      "Member coupon status is invalid.",
    );
  });

  it("preserves the valid-coupon GET contract and forwards AbortSignal", async () => {
    const request = vi.fn().mockResolvedValue(couponWire);
    const transport = {
      request,
      requestNullable: vi.fn(),
    } as unknown as CouponApiTransport;
    const signal = new AbortController().signal;
    const api = createCouponApi(transport);

    await expect(api.getCampaigns({ signal })).resolves.toEqual({
      coupons: [expect.objectContaining({ id: 3, discountValue: 10000 })],
    });

    expect(request).toHaveBeenCalledWith({
      method: "GET",
      path: "/coupons",
      signal,
    });
    expect(request.mock.calls.at(0)?.at(0)).not.toHaveProperty("body");
    expect(request.mock.calls.at(0)?.at(0)).not.toHaveProperty("params");
  });

  it.each(Object.entries(issueContract))(
    "reads %s from the issue GET without a request body",
    async (status, response) => {
      const request = vi.fn().mockResolvedValue(response);
      const api = createCouponApi({ request, requestNullable: vi.fn() });
      const signal = new AbortController().signal;

      await expect(api.getIssueStatus(3, { signal })).resolves.toBe(status);
      expect(request.mock.calls).toStrictEqual([
        [{ method: "GET", path: "/coupons/3/issue", signal }],
      ]);
    },
  );

  it("rejects an unknown issue status", async () => {
    const request = vi.fn().mockResolvedValue({ status: "UNKNOWN" });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    await expect(api.getIssueStatus(3)).rejects.toThrow(
      "Coupon issue status is invalid.",
    );
  });

  it("preserves the coupon-issue POST contract with no body", async () => {
    const requestNullable = vi.fn().mockResolvedValue(null);
    const transport = {
      request: vi.fn(),
      requestNullable,
    } as unknown as CouponApiTransport;
    const signal = new AbortController().signal;
    const api = createCouponApi(transport);

    await expect(api.issue(3, { signal })).resolves.toBeUndefined();

    expect(requestNullable).toHaveBeenCalledWith({
      method: "POST",
      path: "/coupons/3/issue",
      signal,
    });
    expect(requestNullable.mock.calls.at(0)?.at(0)).not.toHaveProperty("body");
    expect(requestNullable.mock.calls.at(0)?.at(0)).not.toHaveProperty(
      "params",
    );
  });
});
