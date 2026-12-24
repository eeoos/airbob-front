import { act, renderHook } from "@testing-library/react";
import type {
  AccommodationCoupon,
  AccommodationMemberCoupon,
} from "../../features/accommodations/detail/public";
import type { SessionSubject } from "../../platform/session/sessionScope";
import { testSessionRuntimeLeaseId } from "../../test/sessionFixtures";
import { useAccommodationCouponCommand } from "./useAccommodationCouponCommand";

const mockIssueCoupon = vi.fn();
const getIssueStatus = vi.fn();
const refreshMyCoupons = vi.fn();
const refreshCampaigns = vi.fn();
vi.mock("../../features/accommodations/detail/public", async () => ({
  ...(await vi.importActual<
    typeof import("../../features/accommodations/detail/public")
  >("../../features/accommodations/detail/public")),
  accommodationCouponApi: {
    getIssueStatus: (...args: unknown[]) => getIssueStatus(...args),
    issue: (...args: unknown[]) => mockIssueCoupon(...args),
  },
}));
const campaign: Extract<AccommodationCoupon, { kind: "campaign" }> = {
  id: 31,
  name: "만원 할인",
  description: null,
  discountType: "FIXED_AMOUNT",
  discountValue: 10000,
  maxDiscountAmount: null,
  minPaymentPrice: 50000,
  kind: "campaign",
  issuanceStatus: "OPEN",
  issueStartAt: "2025-12-31T15:00:00Z",
  issueEndAt: "2026-12-30T15:00:00Z",
  usableFrom: "2025-12-31T15:00:00Z",
  usableUntil: "2026-12-30T15:00:00Z",
  totalQuantity: 10,
};
const owned: AccommodationMemberCoupon = {
  ...campaign,
  kind: "owned",
  status: "AVAILABLE",
};
const authenticatedScope = {
  subject: "subject:member_1" as SessionSubject,
  epoch: 2,
  runtimeLeaseId: testSessionRuntimeLeaseId,
};
type Options = Parameters<typeof useAccommodationCouponCommand>[0];
const createOptions = (overrides: Partial<Options> = {}): Options => ({
  accommodationId: 7,
  isAuthenticated: true,
  isCurrentAccommodationPath: () => true,
  onError: vi.fn(),
  onNotice: vi.fn(),
  requestAuthentication: vi.fn(),
  routeLease: { isCurrent: () => true },
  session: {
    captureAuthenticatedSession: () => authenticatedScope,
    isCurrentSession: () => true,
  },
  scope: authenticatedScope,
  totalPrice: 100000,
  refreshMyCoupons,
  refreshCampaigns,
  ...overrides,
});

describe("useAccommodationCouponCommand", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getIssueStatus.mockReset().mockResolvedValue("SAVED");
    mockIssueCoupon.mockReset().mockResolvedValue(undefined);
    refreshMyCoupons.mockReset().mockResolvedValue({ coupons: [owned] });
    refreshCampaigns.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  it.each([
    undefined,
    { code: "CP003", kind: "conflict" },
    { code: "CP015", kind: "server" },
    { kind: "network" },
    { kind: "timeout" },
    { kind: "server" },
  ])(
    "confirms once after %j and waits for an explicit application",
    async (failure) => {
      if (failure) mockIssueCoupon.mockRejectedValue(failure);
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(1000);
      expect(getIssueStatus).toHaveBeenCalledTimes(1);
      expect(getIssueStatus).toHaveBeenCalledWith(31, {
        signal: expect.any(AbortSignal),
      });
      expect(refreshMyCoupons).not.toHaveBeenCalled();
      expect(refreshCampaigns).not.toHaveBeenCalled();
      expect(result.current.issueResults.get(31)).toBe("saved");
      expect(result.current.selectedCouponId).toBeNull();
      expect(result.current.issuingCouponId).toBeNull();
      expect(options.onError).toHaveBeenCalledExactlyOnceWith(null);
      expect(options.onNotice).not.toHaveBeenCalled();
      await act(async () => {
        await result.current.issueCoupon(campaign);
      });
      expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
      expect(refreshMyCoupons).toHaveBeenCalledTimes(1);
      expect(result.current.selectedCouponId).toBe(31);
    },
  );

  it.each(["CP001", "CP002", "CP005", "CP012"])(
    "refreshes only campaigns for %s",
    async (code) => {
      mockIssueCoupon.mockRejectedValue({
        code,
        kind: code === "CP012" ? "server" : "http",
      });
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(5000);
      expect(refreshCampaigns).toHaveBeenCalledTimes(1);
      expect(getIssueStatus).not.toHaveBeenCalled();
      expect(refreshMyCoupons).not.toHaveBeenCalled();
      expect(options.onError).toHaveBeenLastCalledWith(expect.any(String));
      expect(options.onNotice).not.toHaveBeenCalled();
      expect(result.current.issuingCouponId).toBeNull();
    },
  );

  it.each(["SAVED", "SAVING"])(
    "preserves a rejection after %s even if the owned refresh fails",
    async (status) => {
      getIssueStatus.mockResolvedValue(status);
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(3000);
      expect(refreshMyCoupons).not.toHaveBeenCalled();
      mockIssueCoupon.mockRejectedValueOnce({ code: "CP002" });
      refreshMyCoupons.mockRejectedValueOnce(new Error("network"));
      await act(async () => {
        await result.current.issueCoupon({ ...campaign, id: 32 });
      });
      expect(refreshCampaigns).toHaveBeenCalledTimes(1);
      expect(refreshMyCoupons).toHaveBeenCalledTimes(1);
      expect(options.onError).toHaveBeenLastCalledWith(
        "쿠폰이 모두 소진되었습니다.",
      );
    },
  );

  it.each(["network", "timeout", "server"])(
    "reports the original %s failure only when unresolved",
    async (kind) => {
      mockIssueCoupon.mockRejectedValue({ kind });
      getIssueStatus.mockRejectedValue({ kind: "network" });
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(2999);
      expect(options.onError).toHaveBeenCalledExactlyOnceWith(null);
      await advance(1);
      expect(options.onError).toHaveBeenLastCalledWith(
        kind === "server"
          ? "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요."
          : "네트워크 연결을 확인한 뒤 다시 시도해주세요.",
      );
      expect(getIssueStatus).toHaveBeenCalledTimes(2);
      expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
      expect(result.current.issueResults.size).toBe(0);
      expect(refreshCampaigns).not.toHaveBeenCalled();
      expect(options.onNotice).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, "CP003", "CP015"])(
    "locks received coupons after %s and only known SAVING",
    async (code) => {
      if (code) mockIssueCoupon.mockRejectedValue({ code, kind: "server" });
      getIssueStatus
        .mockResolvedValueOnce("SAVING")
        .mockRejectedValue({ code: "CP015" });
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(3000);
      expect(result.current.issueResults.get(31)).toBe("received");
      expect(options.onNotice).toHaveBeenCalledExactlyOnceWith(
        "쿠폰을 받았어요. 쿠폰함에 곧 표시됩니다",
      );
      await act(async () => {
        await result.current.issueCoupon(campaign);
      });
      expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
      expect(refreshMyCoupons).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, "CP003", "CP015"])(
    "announces unresolved %s without locking the campaign",
    async (code) => {
      if (code) mockIssueCoupon.mockRejectedValue({ code, kind: "server" });
      getIssueStatus.mockResolvedValue("NOT_ISSUED");
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(3000);
      expect(result.current.issueResults.size).toBe(0);
      expect(options.onNotice).toHaveBeenCalledExactlyOnceWith(
        "발급 결과를 확인하고 있습니다. 쿠폰함에서 확인해 주세요",
      );
      expect(options.onError).toHaveBeenCalledExactlyOnceWith(null);
      expect(result.current.issuingCouponId).toBeNull();
    },
  );

  it("applies an owned coupon without issuing again", async () => {
    const options = createOptions();
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(mockIssueCoupon).not.toHaveBeenCalled();
    expect(refreshMyCoupons).toHaveBeenCalledTimes(1);
    expect(result.current.selectedCouponId).toBe(31);
  });
  it.each(["UPCOMING", "SOLD_OUT"] as const)(
    "does not issue a %s campaign",
    async (issuanceStatus) => {
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      await act(async () => {
        await result.current.issueCoupon({ ...campaign, issuanceStatus });
      });
      expect(mockIssueCoupon).not.toHaveBeenCalled();
      expect(refreshMyCoupons).not.toHaveBeenCalled();
      expect(result.current.selectedCouponId).toBeNull();
    },
  );
  it.each(["USED", "UPCOMING", "EXPIRED"] as const)(
    "checks an explicit application after CP003 when the owned coupon is %s",
    async (status) => {
      mockIssueCoupon.mockRejectedValue(
        Object.assign(new Error("already issued"), { code: "CP003" }),
      );
      refreshMyCoupons.mockResolvedValue({ coupons: [{ ...owned, status }] });
      const options = createOptions();
      const { result } = renderHook(() =>
        useAccommodationCouponCommand(options),
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(1000);
      expect(refreshMyCoupons).not.toHaveBeenCalled();
      await act(async () => {
        await result.current.issueCoupon(campaign);
      });
      expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
      expect(refreshMyCoupons).toHaveBeenCalledTimes(1);
      expect(result.current.selectedCouponId).toBeNull();
      expect(options.onError).toHaveBeenLastCalledWith(
        expect.stringContaining("적용할 수 있는 상태와 금액"),
      );
    },
  );
  it("rejects an owned coupon that expires between display and selection", async () => {
    refreshMyCoupons.mockResolvedValue({
      coupons: [{ ...owned, status: "EXPIRED" }],
    });
    const options = createOptions();
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(result.current.selectedCouponId).toBeNull();
    expect(mockIssueCoupon).not.toHaveBeenCalled();
  });
  it("does not apply when the owned read fails or no longer contains the coupon", async () => {
    refreshMyCoupons
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ coupons: [] });
    const options = createOptions();
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(result.current.selectedCouponId).toBeNull();
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(result.current.selectedCouponId).toBeNull();
    expect(options.onError).toHaveBeenCalledTimes(4);
  });
  it("may issue below the minimum but cannot apply the coupon", async () => {
    const options = createOptions({ totalPrice: 40000 });
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    act(() => {
      void result.current.issueCoupon(campaign);
    });
    await advance(1000);
    await act(async () => {
      await result.current.issueCoupon(campaign);
    });
    expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
    expect(result.current.selectedCouponId).toBeNull();
    expect(refreshMyCoupons).not.toHaveBeenCalled();
  });

  it("suppresses duplicate and competing actions across a date change", async () => {
    let current = true;
    const options = createOptions({ routeLease: { isCurrent: () => current } });
    const { result, rerender } = renderHook(
      (props: Options) => useAccommodationCouponCommand(props),
      { initialProps: options },
    );
    act(() => {
      void result.current.issueCoupon(campaign);
      void result.current.issueCoupon(campaign);
    });
    await advance(500);
    current = false;
    rerender({
      ...options,
      routeLease: { isCurrent: () => true },
      totalPrice: 40000,
    });
    expect(result.current.issuingCouponId).toBe(31);
    act(() => {
      void result.current.issueCoupon({ ...campaign, id: 32 });
      void result.current.issueCoupon({
        ...owned,
        id: 33,
        minPaymentPrice: null,
      });
    });
    await advance(500);
    expect(result.current.issueResults.get(31)).toBe("saved");
    expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
    expect(refreshMyCoupons).not.toHaveBeenCalled();
    expect(result.current.issuingCouponId).toBeNull();
  });

  it("drops a selection and cancels pending application on date changes", async () => {
    const options = createOptions();
    const { result, rerender } = renderHook(
      (props: Options) => useAccommodationCouponCommand(props),
      { initialProps: options },
    );
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(result.current.selectedCouponId).toBe(31);
    const read = Promise.resolve({ coupons: [owned] });
    refreshMyCoupons.mockReturnValue(read);
    act(() => {
      void result.current.issueCoupon(owned);
    });
    rerender({
      ...options,
      routeLease: { isCurrent: () => true },
      totalPrice: 40000,
    });
    await act(async () => {
      await read;
    });
    expect(result.current.selectedCouponId).toBeNull();
    expect(result.current.issuingCouponId).toBeNull();
  });

  it("continues confirmation if the path is restored before the first check", async () => {
    let samePath = true;
    const options = createOptions({
      isCurrentAccommodationPath: () => samePath,
    });
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    act(() => {
      void result.current.issueCoupon(campaign);
    });
    await advance(500);
    samePath = false;
    await advance(499);
    samePath = true;
    await advance(1);
    expect(getIssueStatus).toHaveBeenCalledTimes(1);
    expect(result.current.issueResults.get(31)).toBe("saved");
    expect(refreshMyCoupons).not.toHaveBeenCalled();
  });

  it("refreshes owned coupons once and stays silent if the path changes before unmount", async () => {
    let samePath = true;
    const options = createOptions({
      isCurrentAccommodationPath: () => samePath,
      routeLease: { isCurrent: () => samePath },
    });
    getIssueStatus.mockResolvedValue("SAVING");
    refreshMyCoupons.mockRejectedValueOnce(new Error("network"));
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    act(() => {
      void result.current.issueCoupon(campaign);
    });
    await advance(500);
    samePath = false;
    await advance(5000);
    expect(getIssueStatus).not.toHaveBeenCalled();
    expect(refreshMyCoupons).toHaveBeenCalledTimes(1);
    expect(options.onNotice).not.toHaveBeenCalled();
    expect(options.onError).toHaveBeenCalledExactlyOnceWith(null);
    expect(result.current.issueResults.size).toBe(0);
  });

  it.each(["leave", "logout", "change accommodation", "401"])(
    "stops pending checks and notices on %s",
    async (event) => {
      let current = true;
      const options = createOptions({
        session: {
          captureAuthenticatedSession: () => authenticatedScope,
          isCurrentSession: () => current,
        },
      });
      getIssueStatus.mockImplementation(async () => {
        if (event === "401") {
          current = false;
          throw Object.assign(new Error("expired"), {
            status: 401,
            kind: "authentication",
          });
        }
        return "SAVING";
      });
      const { result, rerender, unmount } = renderHook(
        (props: Options) => useAccommodationCouponCommand(props),
        { initialProps: options },
      );
      act(() => {
        void result.current.issueCoupon(campaign);
      });
      await advance(500);
      if (event === "leave") unmount();
      if (event === "logout") current = false;
      if (event === "change accommodation")
        rerender({ ...options, accommodationId: 8 });
      await advance(5000);
      expect(getIssueStatus).toHaveBeenCalledTimes(event === "401" ? 1 : 0);
      expect(options.onError).toHaveBeenCalledExactlyOnceWith(null);
      expect(options.onNotice).not.toHaveBeenCalled();
      expect(refreshCampaigns).not.toHaveBeenCalled();
      expect(refreshMyCoupons).not.toHaveBeenCalled();
    },
  );

  it("ignores an owned read completing after a session change", async () => {
    let resolveRead!: (value: { coupons: AccommodationMemberCoupon[] }) => void;
    const pending = new Promise<{ coupons: AccommodationMemberCoupon[] }>(
      (resolve) => {
        resolveRead = resolve;
      },
    );
    refreshMyCoupons.mockReturnValue(pending);
    let current = true;
    const options = createOptions({
      session: {
        captureAuthenticatedSession: () => authenticatedScope,
        isCurrentSession: () => current,
      },
    });
    const { result } = renderHook(() => useAccommodationCouponCommand(options));
    let action: Promise<void> | undefined;
    act(() => {
      action = result.current.issueCoupon(owned);
    });
    current = false;
    await act(async () => {
      resolveRead({ coupons: [owned] });
      await action;
    });
    expect(result.current.selectedCouponId).toBeNull();
    expect(options.onError).toHaveBeenCalledTimes(1);
  });
  it("does not carry an applied coupon into a different authenticated scope", async () => {
    const options = createOptions();
    const { result, rerender } = renderHook(
      (props: Options) => useAccommodationCouponCommand(props),
      { initialProps: options },
    );
    await act(async () => {
      await result.current.issueCoupon(owned);
    });
    expect(result.current.selectedCouponId).toBe(31);
    rerender({
      ...options,
      scope: { subject: "subject:member_2" as SessionSubject, epoch: 3 },
    });
    expect(result.current.selectedCouponId).toBeNull();
  });
});
