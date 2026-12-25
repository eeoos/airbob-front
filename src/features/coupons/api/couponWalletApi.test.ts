import { createCouponApi } from "./couponApiFactory";
import owned from "./__fixtures__/member-coupons.json";

const couponWithStatus = (status: string) => {
  const coupon = owned.infos.find((info) => info.status === status);
  if (!coupon) throw new Error("Missing coupon in test data");
  return coupon;
};
const available = couponWithStatus("AVAILABLE");
const upcoming = couponWithStatus("UPCOMING");
const used = couponWithStatus("USED");
const expired = couponWithStatus("EXPIRED");
const last = { has_next: false, next_cursor: null, current_size: 1 };

describe("coupon wallet API", () => {
  it("requests current coupons before paging past 20 newer expired coupons", async () => {
    const all = [...Array.from({ length: 20 }, () => expired), available];
    const request = vi.fn().mockImplementation(({ params }) => {
      const rows =
        params?.filterType === "CURRENT"
          ? all.filter((info) => info.status === "AVAILABLE")
          : all;
      return { infos: rows.slice(0, 20), page_info: last };
    });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    const signal = new AbortController().signal;

    const page = await api.getWalletPage("CURRENT", { signal });
    expect(page.coupons.map((coupon) => coupon.id)).toEqual([
      available.coupon_id,
    ]);
    expect(page.nextCursor).toBeNull();
    expect(request).toHaveBeenCalledExactlyOnceWith({
      method: "GET",
      path: "/members/me/coupons",
      params: { filterType: "CURRENT", size: 20 },
      signal,
    });
  });

  it.each([
    ["CURRENT", [upcoming, available]],
    ["HISTORY", [used, expired]],
  ] as const)(
    "keeps server order and the opaque %s cursor",
    async (filterType, infos) => {
      const cursor = "server+/next==";
      const request = vi
        .fn()
        .mockResolvedValueOnce({
          infos,
          page_info: { current_size: 2, has_next: true, next_cursor: cursor },
        })
        .mockResolvedValueOnce({
          infos: [],
          page_info: { ...last, current_size: 0 },
        });
      const api = createCouponApi({ request, requestNullable: vi.fn() });
      const page = await api.getWalletPage(filterType);
      expect(page.coupons.map((coupon) => coupon.status)).toEqual(
        infos.map((info) => info.status),
      );
      expect(page.nextCursor).toBe(cursor);
      await expect(api.getWalletPage(filterType, { cursor })).resolves.toEqual({
        coupons: [],
        nextCursor: null,
      });
      expect(request.mock.calls.map(([input]) => input.params)).toStrictEqual([
        { filterType, size: 20 },
        { filterType, size: 20, cursor },
      ]);
    },
  );

  it.each([
    ["CURRENT", used],
    ["HISTORY", upcoming],
    ["CURRENT", { ...available, status: "UNKNOWN" }],
    ["CURRENT", { ...available, usable_from: "2026-02-29T02:00:00Z" }],
    ["CURRENT", { ...available, usable_until: "2026-10-10T02:00:00" }],
    ["CURRENT", { ...available, usable_until: available.usable_from }],
  ] as const)(
    "rejects a wrong status or invalid period for %s",
    async (filter, coupon) => {
      const request = vi
        .fn()
        .mockResolvedValue({ infos: [coupon], page_info: last });
      const api = createCouponApi({ request, requestNullable: vi.fn() });
      await expect(api.getWalletPage(filter)).rejects.toThrow(TypeError);
    },
  );

  it.each([
    undefined,
    { ...last, current_size: 0 },
    { ...last, has_next: "false" },
    { ...last, next_cursor: "unexpected" },
    { ...last, has_next: true },
    { ...last, has_next: true, next_cursor: " " },
    { ...last, has_next: true, next_cursor: "same" },
  ])("rejects inconsistent pagination %#", async (pageInfo) => {
    const request = vi
      .fn()
      .mockResolvedValue({ infos: [available], page_info: pageInfo });
    const api = createCouponApi({ request, requestNullable: vi.fn() });
    await expect(
      api.getWalletPage("CURRENT", { cursor: "same" }),
    ).rejects.toThrow(TypeError);
  });
});
