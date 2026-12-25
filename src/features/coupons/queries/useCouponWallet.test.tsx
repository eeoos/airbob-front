import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { createHttpAppError } from "../../../platform/http/errors";
import { createQueryClient } from "../../../platform/query/createQueryClient";
import type { SessionQueryScope } from "../../../platform/query/sessionScope";
import { couponApi } from "../api/couponApi";
import type { WalletFilter, WalletPage } from "../model/coupon";
import { couponReadQueryKeys } from "./queryKeys";
import { useCouponWallet } from "./useCouponWallet";

const scope = { subject: "subject:first", epoch: 1 } as SessionQueryScope;
const page = (id: number, nextCursor: string | null = null): WalletPage => ({
  coupons: [
    {
      kind: "owned",
      id,
      name: "쿠폰 " + id,
      description: null,
      status: "AVAILABLE",
      discountType: "FIXED_AMOUNT",
      discountValue: 1000,
      minPaymentPrice: null,
      maxDiscountAmount: null,
      usableFrom: "2026-01-01T00:00:00Z",
      usableUntil: "2027-01-01T00:00:00Z",
    },
  ],
  nextCursor,
});
const rejected = createHttpAppError({ status: 400, backendCode: "C010" });

function setup(initialScope: SessionQueryScope = scope) {
  const client = createQueryClient();
  client.setQueryData(couponReadQueryKeys.memberCoupons(scope), page(99));
  const view = renderHook(
    ({ scope, filter }: { scope: SessionQueryScope; filter: WalletFilter }) =>
      useCouponWallet(scope, filter),
    {
      initialProps: { scope: initialScope, filter: "CURRENT" as WalletFilter },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  return { ...view, client };
}

describe("useCouponWallet", () => {
  afterEach(() => vi.restoreAllMocks());

  it("isolates tabs, members, generations and booking reads, cancelling obsolete requests", async () => {
    let finish!: (value: WalletPage) => void;
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(page(2))
      .mockResolvedValueOnce(page(3))
      .mockImplementation(() => new Promise(() => {}));
    const { result, rerender, unmount, client } = setup({
      subject: null,
      epoch: 0,
    });
    expect(get).not.toHaveBeenCalled();
    rerender({ scope, filter: "CURRENT" });
    expect(result.current.coupons).toEqual([]);
    rerender({ scope, filter: "HISTORY" });
    expect(get.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(2).coupons),
    );
    await act(async () => finish(page(1)));
    expect(result.current.coupons).toEqual(page(2).coupons);
    rerender({ scope: { ...scope, epoch: 2 }, filter: "HISTORY" });
    expect(result.current.coupons).toEqual([]);
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(3).coupons),
    );
    rerender({
      scope: { subject: "subject:other", epoch: 2 } as SessionQueryScope,
      filter: "HISTORY",
    });
    expect(result.current.coupons).toEqual([]);
    unmount();
    expect(get.mock.calls[3]?.[1]?.signal?.aborted).toBe(true);
    expect(
      client.getQueryData(couponReadQueryKeys.memberCoupons(scope)),
    ).toEqual(page(99));
  });

  it("shares an in-flight page, appends once and stops on the last page", async () => {
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "next"))
      .mockResolvedValueOnce(page(2));
    const { result } = setup();
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => {
      result.current.loadMore();
      result.current.loadMore();
    });
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    expect(result.current.hasNext).toBe(false);
    act(() => result.current.loadMore());
    expect(
      get.mock.calls.map(([filter, params]) => [filter, params?.cursor]),
    ).toEqual([
      ["CURRENT", undefined],
      ["CURRENT", "next"],
    ]);
  });

  it("recovers one rejected cursor and stops when the replacement is rejected", async () => {
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "old"))
      .mockRejectedValueOnce(rejected)
      .mockResolvedValueOnce(page(2, "new"))
      .mockRejectedValueOnce(rejected)
      .mockResolvedValueOnce(page(3));
    const { result } = setup();
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(2).coupons),
    );
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.isError).toBe(true));
    act(() => result.current.loadMore());
    expect(get).toHaveBeenCalledTimes(4);
    expect(result.current.coupons).toEqual(page(2).coupons);
    act(() => result.current.retry());
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(3).coupons),
    );
    expect(get.mock.calls.map(([, options]) => options?.cursor)).toEqual([
      undefined,
      "old",
      undefined,
      "new",
      undefined,
    ]);
  });

  it("keeps all cards if recovery fails, then replaces the list and cursor on successful retry", async () => {
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "two"))
      .mockResolvedValueOnce(page(2, "bad"))
      .mockRejectedValueOnce(rejected)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page(3, "fresh"))
      .mockResolvedValueOnce(page(4));
    const { result } = setup();
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.coupons).toEqual([
      ...page(1).coupons,
      ...page(2).coupons,
    ]);
    act(() => result.current.retry());
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(3).coupons),
    );
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    expect(get.mock.calls.map(([, options]) => options?.cursor)).toEqual([
      undefined,
      "two",
      "bad",
      undefined,
      undefined,
      "fresh",
    ]);
  });

  it("refreshes only page one once, retaining all cards until a successful replacement", async () => {
    let finish!: (value: WalletPage) => void;
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "two"))
      .mockResolvedValueOnce(page(2, "old"))
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(page(4));
    const { result } = setup();
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.coupons).toHaveLength(2);
    act(() => {
      result.current.refresh();
      result.current.refresh();
      result.current.loadMore();
    });
    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(get).toHaveBeenCalledTimes(4);
    expect(result.current.coupons).toHaveLength(2);
    await act(async () => finish(page(3, "fresh")));
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(3).coupons),
    );
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    expect(get.mock.calls.map(([, options]) => options?.cursor)).toEqual([
      undefined,
      "two",
      undefined,
      undefined,
      "fresh",
    ]);
  });

  it("does not poll or check issuance while a saved coupon is missing", async () => {
    vi.useFakeTimers();
    try {
      const get = vi
        .spyOn(couponApi, "getWalletPage")
        .mockResolvedValue({ coupons: [], nextCursor: null });
      const status = vi.spyOn(couponApi, "getIssueStatus");
      const { unmount } = setup();
      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      expect(get).toHaveBeenCalledOnce();
      expect(status).not.toHaveBeenCalled();
      unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries the failed request, using a cursor only after an interrupted append", async () => {
    const offline = new Error("offline");
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockRejectedValueOnce(offline)
      .mockResolvedValueOnce(page(1, "next"))
      .mockRejectedValueOnce(offline)
      .mockResolvedValueOnce(page(2, "more"))
      .mockRejectedValueOnce(offline)
      .mockResolvedValueOnce(page(3));
    const { result } = setup();
    await waitFor(() => expect(result.current.isError).toBe(true));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.coupons).toEqual(page(1).coupons);
    act(() => result.current.loadMore());
    expect(get).toHaveBeenCalledTimes(3);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.coupons).toHaveLength(2));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.isError).toBe(true));
    act(() => result.current.retry());
    await waitFor(() =>
      expect(result.current.coupons).toEqual(page(3).coupons),
    );
    expect(get.mock.calls.map(([, options]) => options?.cursor)).toEqual([
      undefined,
      undefined,
      "next",
      "next",
      undefined,
      undefined,
    ]);
  });

  it("drops the bottom retry indicator when the selected tab changes", async () => {
    const pending = () => new Promise<WalletPage>(() => {});
    vi.spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "next"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(pending);
    const { result, rerender } = setup();
    await waitFor(() => expect(result.current.hasNext).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.isError).toBe(true));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.isRetrying).toBe(true));
    expect(result.current.feedbackAtTop).toBe(false);
    rerender({ scope, filter: "HISTORY" });
    expect(result.current.isFetching).toBe(true);
    expect(result.current.isRetrying).toBe(false);
    expect(result.current.feedbackAtTop).toBe(true);
    expect(result.current.coupons).toEqual([]);
  });

  it("reports an offline first read and waits for an explicit retry", async () => {
    const wasOnline = onlineManager.isOnline();
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page(1));
    try {
      onlineManager.setOnline(false);
      const { result, client } = setup();
      const onOnline = vi.spyOn(client.getQueryCache(), "onOnline");
      await waitFor(() => expect(result.current.isError).toBe(true));
      act(() => onlineManager.setOnline(true));
      await waitFor(() => expect(onOnline).toHaveBeenCalledOnce());
      expect(get).toHaveBeenCalledOnce();
      act(() => result.current.retry());
      await waitFor(() =>
        expect(result.current.coupons).toEqual(page(1).coupons),
      );
    } finally {
      onlineManager.setOnline(wasOnline);
    }
  });

  it("keeps the next cursor through an offline read, rerender and reconnect", async () => {
    const wasOnline = onlineManager.isOnline();
    const get = vi
      .spyOn(couponApi, "getWalletPage")
      .mockResolvedValueOnce(page(1, "second"))
      .mockResolvedValueOnce(page(2, "third"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page(3));
    const { result, rerender, client } = setup();
    const onOnline = vi.spyOn(client.getQueryCache(), "onOnline");
    try {
      await waitFor(() => expect(result.current.hasNext).toBe(true));
      act(() => result.current.loadMore());
      await waitFor(() => expect(result.current.coupons).toHaveLength(2));
      act(() => {
        onlineManager.setOnline(false);
        result.current.loadMore();
      });
      rerender({ scope, filter: "CURRENT" });
      await waitFor(() => expect(result.current.isError).toBe(true));
      act(() => onlineManager.setOnline(true));
      await waitFor(() => expect(onOnline).toHaveBeenCalledOnce());
      expect(result.current.coupons).toHaveLength(2);
      expect(get).toHaveBeenCalledTimes(3);
      act(() => result.current.retry());
      await waitFor(() => expect(result.current.coupons).toHaveLength(3));
      expect(get.mock.calls.map(([, options]) => options?.cursor)).toEqual([
        undefined,
        "second",
        "third",
        "third",
      ]);
    } finally {
      onlineManager.setOnline(wasOnline);
    }
  });
});
