import { act, render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { accommodationAmenityCatalog } from "../../features/accommodations/public";
import { AppError } from "../../platform/http/errors";
import type { SessionSubject } from "../../platform/session/sessionScope";
import { testSessionRuntimeLeaseId } from "../../test/sessionFixtures";
import { AccommodationDetailController } from "./AccommodationDetailController";
import type { AccommodationDetailScreenProps } from "./AccommodationDetailScreen";

const mockDetailQuery = vi.fn();
const mockAvailabilityQuery = vi.fn();
const mockCouponsQuery = vi.fn();
const mockMemberCouponsQuery = vi.fn();
const mockReviewsQuery = vi.fn();
const mockIssueCoupon = vi.fn();
const mockIssueStatus = vi.fn();
const mockStartReservation = vi.fn();
const mockDisposeReservation = vi.fn();
let capturedScreenProps: AccommodationDetailScreenProps | null = null;

vi.mock("../../features/accommodations/detail/public", async () => ({
  ...(await vi.importActual<
    typeof import("../../features/accommodations/detail/public")
  >("../../features/accommodations/detail/public")),
  useAccommodationDetailReadQuery: (...args: unknown[]) =>
    mockDetailQuery(...args),
  useAccommodationAvailabilityReadQuery: (...args: unknown[]) =>
    mockAvailabilityQuery(...args),
}));

vi.mock("../../features/coupons/public", async () => ({
  ...(await vi.importActual<typeof import("../../features/coupons/public")>(
    "../../features/coupons/public",
  )),
  couponApi: {
    getIssueStatus: (...args: unknown[]) => mockIssueStatus(...args),
    issue: (...args: unknown[]) => mockIssueCoupon(...args),
  },
  useCouponCampaignsReadQuery: (...args: unknown[]) =>
    mockCouponsQuery(...args),
  useMemberCouponsReadQuery: (...args: unknown[]) =>
    mockMemberCouponsQuery(...args),
}));

vi.mock("../../features/reviews/public", async () => ({
  ...(await vi.importActual<typeof import("../../features/reviews/public")>(
    "../../features/reviews/public",
  )),
  useAccommodationReviewsReadQuery: (...args: unknown[]) =>
    mockReviewsQuery(...args),
}));

vi.mock("./AccommodationDetailScreen", () => ({
  AccommodationDetailScreen: (props: AccommodationDetailScreenProps) => {
    capturedScreenProps = props;
    return <div data-testid="accommodation-detail-screen" />;
  },
}));

const accommodation = {
  id: 7,
  name: "테스트 숙소",
  description: "설명",
  type: "HOUSE",
  basePrice: 100000,
  currency: "KRW",
  checkInTime: "15:00:00",
  checkOutTime: "11:00:00",
  timeZoneId: "Asia/Seoul",
  isInWishlist: false,
  addressSummary: {
    country: "대한민국",
    state: null,
    city: "서울",
    district: "마포구",
  },
  coordinate: { latitude: 37.5, longitude: 127 },
  host: { nickname: "호스트", thumbnailImageUrl: null },
  policy: { maxOccupancy: 4, infantOccupancy: 1, petOccupancy: 1 },
  amenities: [],
  images: [],
  reviewSummary: { totalCount: 0, averageRating: 0 },
};

const availability = {
  accommodationId: 7,
  bookingWindowStartInclusive: "2026-07-10",
  bookingWindowEndExclusive: "2027-07-10",
  unavailableRanges: [],
};

const authenticatedScope = {
  subject: "subject:member_1" as SessionSubject,
  epoch: 3,
  runtimeLeaseId: testSessionRuntimeLeaseId,
};

const session = {
  captureAuthenticatedSession: vi.fn(() => authenticatedScope),
  isCurrentSession: vi.fn(() => true),
};

const flowHandle = {
  flowId: "10000000-0000-4000-8000-000000000001",
  locator: { kind: "accommodation" as const, accommodationId: 7 },
};

const quoteSnapshot = {
  phase: "quoted" as const,
  flowId: flowHandle.flowId,
  accommodationId: 7,
  reservationUid: null,
  checkIn: "2026-07-20",
  checkOut: "2026-07-22",
  adultCount: 2,
  childCount: 1,
  infantCount: 0,
  petCount: 0,
  orderName: "테스트 숙소",
  nightlyPrice: 100000,
  nights: 2,
  subtotal: 200000,
  discountAmount: 0,
  amount: 200000,
  currency: "KRW",
  couponId: null,
  couponDisplayName: null,
  serverTime: "2026-07-10T00:00:00Z",
  paymentRequired: true,
  reservationStatus: null,
  paymentAllowed: false,
  holdExpiresAt: null,
  canCheckout: true,
  canPay: false,
  canRetryPayment: false,
  canReleaseHold: false,
};

const bookingWorkflow = {
  quote: (...args: unknown[]) => mockStartReservation(...args),
  load: vi.fn(() => ({ status: "missing" as const })),
  reviseQuote: vi.fn(),
  checkout: vi.fn(),
  prepareGateway: vi.fn(),
  pay: vi.fn(),
  releaseHold: vi.fn(),
  acknowledgeTerminal: vi.fn(),
  acknowledgeReservationStatusDrift: vi.fn(),
  abandonUnheld: vi.fn(() => ({ status: "abandoned" as const })),
  dispose: mockDisposeReservation,
};

const coupon = {
  id: 31,
  name: "만원 할인",
  description: null,
  discountType: "FIXED_AMOUNT" as const,
  discountValue: 10000,
  maxDiscountAmount: null,
  minPaymentPrice: null,
  kind: "campaign" as const,
  issuanceStatus: "OPEN" as const,
  issueStartAt: "2025-12-31T15:00:00Z",
  issueEndAt: "2026-12-30T15:00:00Z",
  usableFrom: "2025-12-31T15:00:00Z",
  usableUntil: "2026-12-30T15:00:00Z",
  totalQuantity: 10,
};

const createProps = (
  overrides: Partial<
    React.ComponentProps<typeof AccommodationDetailController>
  > = {},
) => ({
  accommodationId: 7,
  amenityCatalog: accommodationAmenityCatalog,
  authIntent: {
    claimed: null,
    cancelPending: vi.fn(),
    completeClaim: vi.fn(),
    request: vi.fn(() => true),
  },
  bookingFlowHandle: null,
  bookingRouteState: {
    checkIn: "2026-07-20",
    checkOut: "2026-07-22",
    adultOccupancy: 2,
    childOccupancy: 1,
    infantOccupancy: 0,
    petOccupancy: 0,
  },
  bookingWorkflow,
  isAuthenticated: true,
  isPaymentRecoveryBlocked: false,
  onBookingFlowHandleChange: vi.fn(() => true),
  onOpenPayment: vi.fn(),
  onOpenTrips: vi.fn(),
  onReplaceBookingDates: vi.fn(),
  onTerminalReservation: vi.fn().mockResolvedValue(true),
  recordRecentlyViewed: vi.fn().mockResolvedValue(undefined),
  resolveImageUrl: (path: string | null) => path ?? "",
  routeLease: { isCurrent: () => true },
  scope: authenticatedScope,
  session,
  ...overrides,
});

const getReadyView = () => {
  expect(capturedScreenProps?.state.status).toBe("ready");
  if (!capturedScreenProps || capturedScreenProps.state.status !== "ready") {
    throw new Error("Expected accommodation detail screen to be ready");
  }
  return capturedScreenProps.state.view;
};

const getFirstCoupon = () => {
  const couponView = getReadyView().bookingCard.couponState.coupons[0];
  if (!couponView) {
    throw new Error("Expected the first coupon view to be defined");
  }
  return couponView;
};

const getMockCall = (
  mock: ReturnType<typeof vi.fn>,
  callIndex: number,
  label: string,
) => {
  const call = mock.mock.calls[callIndex];
  if (!call) {
    throw new Error(`Expected ${label} call ${callIndex + 1} to be defined`);
  }
  return call;
};

describe("AccommodationDetailController", () => {
  beforeEach(() => {
    capturedScreenProps = null;
    mockDetailQuery.mockReset();
    mockDetailQuery.mockReturnValue({
      data: accommodation,
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });
    mockAvailabilityQuery.mockReset();
    mockAvailabilityQuery.mockReturnValue({
      data: availability,
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });
    mockMemberCouponsQuery.mockReset();
    mockMemberCouponsQuery.mockReturnValue({
      data: { coupons: [] },
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn().mockResolvedValue({ data: { coupons: [] } }),
    });
    mockCouponsQuery.mockReset();
    mockCouponsQuery.mockReturnValue({
      data: { coupons: [] },
      error: null,
      errorUpdatedAt: 0,
      isError: false,
      isFetching: false,
    });
    mockReviewsQuery.mockReset();
    mockReviewsQuery.mockReturnValue({
      data: undefined,
      dataUpdatedAt: 0,
      error: null,
      errorUpdatedAt: 0,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isError: false,
      isFetchingNextPage: false,
    });
    mockIssueCoupon.mockReset();
    mockIssueStatus.mockReset().mockResolvedValue("SAVED");
    mockStartReservation.mockReset();
    mockStartReservation.mockResolvedValue({
      status: "quoted",
      handle: flowHandle,
      snapshot: quoteSnapshot,
    });
    mockDisposeReservation.mockReset();
    bookingWorkflow.load.mockReset();
    bookingWorkflow.load.mockReturnValue({ status: "missing" });
    bookingWorkflow.checkout.mockReset();
    bookingWorkflow.abandonUnheld.mockReset();
    bookingWorkflow.abandonUnheld.mockReturnValue({ status: "abandoned" });
  });

  it("submits a validated current booking snapshot to one workflow owner", async () => {
    render(<AccommodationDetailController {...createProps()} />);

    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    await waitFor(() => expect(mockStartReservation).toHaveBeenCalledTimes(1));

    expect(mockStartReservation).toHaveBeenCalledWith({
      accommodation: {
        id: 7,
        maxOccupancy: 4,
        maxInfants: 1,
        maxPets: 1,
      },
      availability: {
        accommodationId: 7,
        bookingWindowStartInclusive: "2026-07-10",
        bookingWindowEndExclusive: "2027-07-10",
        unavailableRanges: [],
      },
      appliedCoupon: null,
      intent: {
        type: "reservation.start",
        accommodationId: 7,
        checkIn: "2026-07-20",
        checkOut: "2026-07-22",
        adultCount: 2,
        childCount: 1,
        infantCount: 0,
        petCount: 0,
        couponId: null,
      },
      publishPreparedHandle: expect.any(Function),
      routeLease: expect.any(Object),
    });
  });

  it("keeps detail visible and fails date/reserve actions closed while availability loads", () => {
    mockAvailabilityQuery.mockReturnValue({
      data: undefined,
      error: null,
      isError: false,
      isFetching: true,
      isLoading: true,
      refetch: vi.fn(),
    });

    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state.status).toBe("ready");
    expect(getReadyView().bookingCard.bookingState.availabilityStatus).toBe(
      "loading",
    );
    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("keeps detail visible on availability error and exposes an explicit retry", () => {
    const refetch = vi.fn();
    mockAvailabilityQuery.mockReturnValue({
      data: undefined,
      error: new Error("availability failed"),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch,
    });

    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state.status).toBe("ready");
    expect(getReadyView().bookingCard.bookingState.availabilityStatus).toBe(
      "error",
    );
    act(() => getReadyView().bookingCard.bookingActions.retryAvailability());
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it.each(["loading", "error"] as const)(
    "closes an open picker and blocks stale date callbacks when availability becomes %s",
    async (nextStatus) => {
      const onReplaceBookingDates = vi.fn();
      const props = createProps({ onReplaceBookingDates });
      const view = render(<AccommodationDetailController {...props} />);

      act(() =>
        getReadyView().bookingCard.bookingActions.onDatePickerOpenChange(true),
      );
      expect(getReadyView().bookingCard.bookingState.isDatePickerOpen).toBe(
        true,
      );
      const staleDateCallback =
        getReadyView().bookingCard.bookingActions.handleDateSelect;

      mockAvailabilityQuery.mockReturnValue(
        nextStatus === "loading"
          ? {
              data: availability,
              error: null,
              isError: false,
              isFetching: true,
              isLoading: false,
              refetch: vi.fn(),
            }
          : {
              data: undefined,
              error: new Error("availability failed"),
              isError: true,
              isFetching: false,
              isLoading: false,
              refetch: vi.fn(),
            },
      );
      view.rerender(<AccommodationDetailController {...props} />);

      await waitFor(() =>
        expect(getReadyView().bookingCard.bookingState.isDatePickerOpen).toBe(
          false,
        ),
      );
      expect(getReadyView().bookingCard.bookingState.availabilityStatus).toBe(
        nextStatus,
      );
      act(() =>
        staleDateCallback(new Date(2026, 6, 24), new Date(2026, 6, 25)),
      );
      expect(onReplaceBookingDates).not.toHaveBeenCalled();
    },
  );

  it("keeps the date overlay open after a complete range is selected", async () => {
    const onReplaceBookingDates = vi.fn();
    render(
      <AccommodationDetailController
        {...createProps({ onReplaceBookingDates })}
      />,
    );

    act(() =>
      getReadyView().bookingCard.bookingActions.onDatePickerOpenChange(true),
    );
    const handleDateSelect =
      getReadyView().bookingCard.bookingActions.handleDateSelect;

    act(() => handleDateSelect(new Date(2026, 6, 24), new Date(2026, 6, 27)));

    await waitFor(() =>
      expect(onReplaceBookingDates).toHaveBeenCalledWith(
        "2026-07-24",
        "2026-07-27",
      ),
    );
    expect(getReadyView().bookingCard.bookingState.isDatePickerOpen).toBe(true);
  });

  it("holds a claimed reservation intent through availability failure and resumes after retry", async () => {
    const completeClaim = vi.fn();
    const claimedIntent = {
      type: "reservation.start" as const,
      accommodationId: 7,
      checkIn: "2026-08-10",
      checkOut: "2026-08-13",
      adultCount: 2,
      childCount: 0,
      infantCount: 0,
      petCount: 0,
      couponId: null,
    };
    mockAvailabilityQuery.mockReturnValue({
      data: undefined,
      error: new Error("availability failed"),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });
    const props = createProps({
      authIntent: {
        claimed: {
          attemptId: 23,
          intent: claimedIntent,
          isCurrent: () => true,
        },
        cancelPending: vi.fn(),
        completeClaim,
        request: vi.fn(() => true),
      },
    });
    const view = render(<AccommodationDetailController {...props} />);

    expect(mockStartReservation).not.toHaveBeenCalled();
    expect(completeClaim).not.toHaveBeenCalled();

    mockAvailabilityQuery.mockReturnValue({
      data: availability,
      error: null,
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });
    view.rerender(<AccommodationDetailController {...props} />);

    await waitFor(() => expect(mockStartReservation).toHaveBeenCalledTimes(1));
    expect(completeClaim).toHaveBeenCalledWith(23);
    expect(mockStartReservation).toHaveBeenCalledWith(
      expect.objectContaining({ intent: claimedIntent }),
    );
  });

  it("settles a claimed reservation without quoting during coupon confirmation", async () => {
    vi.useFakeTimers();
    mockAvailabilityQuery.mockReturnValue({ isFetching: true });
    mockCouponsQuery.mockReturnValue({ data: { coupons: [coupon] } });
    const props = createProps({
      authIntent: {
        ...createProps().authIntent,
        claimed: {
          attemptId: 23,
          isCurrent: () => true,
          intent: {
            type: "reservation.start",
            accommodationId: 7,
            checkIn: "2026-07-20",
            checkOut: "2026-07-22",
            adultCount: 2,
            childCount: 1,
            infantCount: 0,
            petCount: 0,
            couponId: null,
          },
        },
      },
    });
    const view = render(<AccommodationDetailController {...props} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    mockAvailabilityQuery.mockReturnValue({ data: availability });
    view.rerender(<AccommodationDetailController {...props} />);
    expect(getFirstCoupon().actionLabel).toBe("처리 중");
    expect(mockStartReservation).not.toHaveBeenCalled();
    expect(props.authIntent.completeClaim).toHaveBeenCalledExactlyOnceWith(23);
    expect(capturedScreenProps?.toast?.message).toBe(
      "쿠폰 확인이 끝난 뒤 예약을 진행해주세요.",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(getFirstCoupon().actionLabel).toBe("적용하기");
    expect(mockStartReservation).not.toHaveBeenCalled();
    expect(props.onOpenPayment).not.toHaveBeenCalled();
  });

  it("keeps the committed reservation workflow live through StrictMode replay", async () => {
    render(
      <StrictMode>
        <AccommodationDetailController {...createProps()} />
      </StrictMode>,
    );

    await act(async () => Promise.resolve());
    expect(mockDisposeReservation).not.toHaveBeenCalled();

    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    await waitFor(() => expect(mockStartReservation).toHaveBeenCalledTimes(1));
  });

  it("resumes the claimed immutable booking instead of remounted UI counts", async () => {
    const completeClaim = vi.fn();
    const claimedIntent = {
      type: "reservation.start" as const,
      accommodationId: 7,
      checkIn: "2026-08-10",
      checkOut: "2026-08-13",
      adultCount: 3,
      childCount: 0,
      infantCount: 1,
      petCount: 1,
      couponId: null,
    };
    render(
      <AccommodationDetailController
        {...createProps({
          authIntent: {
            claimed: {
              attemptId: 19,
              intent: claimedIntent,
              isCurrent: () => true,
            },
            cancelPending: vi.fn(),
            completeClaim,
            request: vi.fn(() => true),
          },
          bookingRouteState: {
            adultOccupancy: 1,
            childOccupancy: 0,
            infantOccupancy: 0,
            petOccupancy: 0,
          },
        })}
      />,
    );

    await waitFor(() => expect(mockStartReservation).toHaveBeenCalledTimes(1));
    const [startRequest] = getMockCall(
      mockStartReservation,
      0,
      "startReservation",
    );
    expect(startRequest?.intent).toEqual(claimedIntent);
    expect(completeClaim).toHaveBeenCalledWith(19);
  });

  it("opens authentication with the exact validated intent returned by the workflow", async () => {
    const requestedIntent = {
      type: "reservation.start" as const,
      accommodationId: 7,
      checkIn: "2026-07-20",
      checkOut: "2026-07-22",
      adultCount: 2,
      childCount: 1,
      infantCount: 0,
      petCount: 0,
      couponId: null,
    };
    mockStartReservation.mockResolvedValue({
      status: "auth-required",
      intent: requestedIntent,
    });
    const request = vi.fn(() => true);
    render(
      <AccommodationDetailController
        {...createProps({
          authIntent: {
            claimed: null,
            cancelPending: vi.fn(),
            completeClaim: vi.fn(),
            request,
          },
          isAuthenticated: false,
          scope: { subject: null, epoch: 3 },
          session: {
            captureAuthenticatedSession: () => null,
            isCurrentSession: () => false,
          },
        })}
      />,
    );

    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    await waitFor(() => expect(request).toHaveBeenCalledWith(requestedIntent));
    expect(getReadyView().authModal.isOpen).toBe(true);
  });

  it("synchronously suppresses duplicate controller continuations", async () => {
    let resolve!: (result: unknown) => void;
    const pending = new Promise((promiseResolve) => {
      resolve = promiseResolve;
    });
    mockStartReservation.mockReturnValue(pending);
    render(<AccommodationDetailController {...createProps()} />);

    act(() => {
      getReadyView().bookingCard.bookingActions.onReserve();
      getReadyView().bookingCard.bookingActions.onReserve();
    });
    expect(mockStartReservation).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve({ status: "handed-off" });
      await pending;
    });
  });

  it("requests authentication with the exact coupon intent before issuing", () => {
    const request = vi.fn(() => true);
    mockCouponsQuery.mockReturnValue({
      data: { coupons: [coupon] },
      isFetching: false,
    });
    render(
      <AccommodationDetailController
        {...createProps({
          authIntent: {
            claimed: null,
            cancelPending: vi.fn(),
            completeClaim: vi.fn(),
            request,
          },
          isAuthenticated: false,
          scope: { subject: null, epoch: 3 },
          session: {
            captureAuthenticatedSession: () => null,
            isCurrentSession: () => false,
          },
        })}
      />,
    );

    act(() => {
      getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });

    expect(request).toHaveBeenCalledWith({
      type: "coupon.issue",
      accommodationId: 7,
      couponId: 31,
    });
    expect(mockIssueCoupon).not.toHaveBeenCalled();
    expect(getReadyView().authModal.isOpen).toBe(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("suppresses duplicate coupon writes and keeps checking across a date change", async () => {
    vi.useFakeTimers();
    let resolveIssue!: () => void;
    const pendingIssue = new Promise<void>((resolve) => {
      resolveIssue = resolve;
    });
    let isRouteCurrent = true;
    mockIssueCoupon.mockReturnValue(pendingIssue);
    mockCouponsQuery.mockReturnValue({
      data: { coupons: [coupon] },
      isFetching: false,
    });
    const initialProps = createProps({
      routeLease: { isCurrent: () => isRouteCurrent },
      session: {
        captureAuthenticatedSession: () => authenticatedScope,
        isCurrentSession: () => true,
      },
    });
    const view = render(<AccommodationDetailController {...initialProps} />);
    const couponView = getFirstCoupon();

    act(() => {
      getReadyView().bookingCard.couponActions.handleIssueCoupon(couponView);
      getReadyView().bookingCard.couponActions.handleIssueCoupon(couponView);
    });
    expect(mockIssueCoupon).toHaveBeenCalledTimes(1);
    expect(getFirstCoupon().isIssuing).toBe(true);

    isRouteCurrent = false;
    view.rerender(
      <AccommodationDetailController
        {...initialProps}
        routeLease={{ isCurrent: () => true }}
      />,
    );
    expect(getFirstCoupon().isIssuing).toBe(true);

    await act(async () => {
      resolveIssue();
      await pendingIssue;
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(mockIssueStatus).toHaveBeenCalledTimes(1);
    expect(getFirstCoupon().isIssuing).toBe(false);
    expect(getReadyView().bookingCard.couponState.selectedCoupon).toBeNull();
  });

  it("uses the changed stay price when the first issue check succeeds", async () => {
    vi.useFakeTimers();
    mockCouponsQuery.mockReturnValue({
      data: { coupons: [{ ...coupon, minPaymentPrice: 150000 }] },
    });
    const props = createProps();
    const view = render(<AccommodationDetailController {...props} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    view.rerender(
      <AccommodationDetailController
        {...props}
        bookingRouteState={{
          ...props.bookingRouteState,
          checkOut: "2026-07-21",
        }}
        routeLease={{ isCurrent: () => true }}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(getFirstCoupon()).toMatchObject({
      actionLabel: "금액 조건 미달",
      isActionEnabled: false,
    });
    expect(getReadyView().bookingCard.bookingState.payablePrice).toBe(100000);
    expect(mockIssueStatus).toHaveBeenCalledTimes(1);
  });

  it.each(["issue", "apply"])(
    "ignores repeated refresh during coupon %s",
    async (action) => {
      vi.useFakeTimers();
      const owned = { ...coupon, kind: "owned", status: "AVAILABLE" };
      const refetchCampaigns = vi.fn();
      const refetchOwned = vi.fn(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve({ data: { coupons: [owned] } }), 800);
          }),
      );
      mockCouponsQuery.mockReturnValue({
        data: { coupons: [coupon] },
        refetch: refetchCampaigns,
      });
      mockMemberCouponsQuery.mockReturnValue({
        data: { coupons: action === "apply" ? [owned] : [] },
        refetch: refetchOwned,
      });
      render(<AccommodationDetailController {...createProps()} />);
      act(() => {
        void getReadyView().bookingCard.couponActions.handleIssueCoupon(
          getFirstCoupon(),
        );
      });
      const card = getReadyView().bookingCard;
      expect(card.couponState.isLoadingCoupons).toBe(false);
      expect(getFirstCoupon().actionLabel).toBe("처리 중");
      card.couponActions.retryCoupons();
      card.couponActions.retryCoupons();
      expect(refetchCampaigns).not.toHaveBeenCalled();
      expect(refetchOwned).toHaveBeenCalledTimes(action === "apply" ? 1 : 0);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(getFirstCoupon().actionLabel).toBe(
        action === "apply" ? "적용 중" : "적용하기",
      );
      getReadyView().bookingCard.couponActions.retryCoupons();
      expect(refetchCampaigns).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps a saved coupon when a rejected issue refreshes campaigns without it", async () => {
    vi.useFakeTimers();
    const other = { ...coupon, id: 32 };
    const owned = { ...coupon, kind: "owned", status: "AVAILABLE" };
    const refetchOwned = vi.fn(async () => {
      const data = { coupons: [owned] };
      mockMemberCouponsQuery.mockReturnValue({ data });
      return { data };
    });
    mockMemberCouponsQuery.mockReturnValue({
      data: { coupons: [] },
      refetch: refetchOwned,
    });
    mockCouponsQuery.mockReturnValue({
      data: { coupons: [coupon, other] },
      refetch: () =>
        mockCouponsQuery.mockReturnValue({
          data: { coupons: [{ ...other, issuanceStatus: "SOLD_OUT" }] },
        }),
    });
    render(<AccommodationDetailController {...createProps()} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(getFirstCoupon().actionLabel).toBe("적용하기");
    expect(refetchOwned).not.toHaveBeenCalled();
    mockIssueCoupon.mockRejectedValueOnce({ code: "CP002" });
    const card = getReadyView().bookingCard;
    const next = card.couponState.coupons.find((item) => item.id === other.id);
    if (!next) throw new Error("Missing second campaign");
    await act(async () => {
      await card.couponActions.handleIssueCoupon(next);
    });
    expect(
      getReadyView().bookingCard.couponState.coupons.map(
        (item) => item.actionLabel,
      ),
    ).toEqual(["적용하기", "매진"]);
    expect(refetchOwned).toHaveBeenCalledTimes(1);
    expect(capturedScreenProps?.toast?.message).toBe(
      "쿠폰이 모두 소진되었습니다.",
    );
  });

  it("keeps the pending coupon visible during a list refresh", async () => {
    vi.useFakeTimers();
    const data = { coupons: [coupon] };
    mockCouponsQuery.mockReturnValue({ data, isFetching: false });
    const props = createProps();
    const view = render(<AccommodationDetailController {...props} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    mockCouponsQuery.mockReturnValue({ data, isFetching: true });
    view.rerender(<AccommodationDetailController {...props} />);
    expect(getReadyView().bookingCard.couponState.isLoadingCoupons).toBe(false);
    expect(getFirstCoupon().actionLabel).toBe("처리 중");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(mockIssueStatus).toHaveBeenCalledTimes(1);
  });

  it("preserves a review list error shown while waiting for SAVED", async () => {
    vi.useFakeTimers();
    mockDetailQuery.mockReturnValue({
      data: {
        ...accommodation,
        reviewSummary: { totalCount: 1, averageRating: 5 },
      },
    });
    mockCouponsQuery.mockReturnValue({ data: { coupons: [coupon] } });
    const props = createProps();
    const view = render(<AccommodationDetailController {...props} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    mockReviewsQuery.mockReturnValue({
      isError: true,
      error: { kind: "network" },
      errorUpdatedAt: 1,
    });
    view.rerender(<AccommodationDetailController {...props} />);
    const reviewError = capturedScreenProps?.toast;
    expect(reviewError?.message).toBe(
      "네트워크 연결을 확인한 뒤 다시 시도해주세요.",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(getFirstCoupon().actionLabel).toBe("적용하기");
    expect(capturedScreenProps?.toast).toEqual(reviewError);
  });

  it("clears the reservation wait message when an owned coupon finishes applying", async () => {
    vi.useFakeTimers();
    const data = {
      coupons: [{ ...coupon, kind: "owned", status: "AVAILABLE" }],
    };
    mockMemberCouponsQuery.mockReturnValue({
      data,
      refetch: () =>
        new Promise((resolve) => setTimeout(() => resolve({ data }), 800)),
    });
    render(<AccommodationDetailController {...createProps()} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    expect(capturedScreenProps?.toast?.message).toBe(
      "쿠폰 확인이 끝난 뒤 예약을 진행해주세요.",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(getFirstCoupon().actionLabel).toBe("적용 중");
    expect(capturedScreenProps?.toast).toBeNull();
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("clears the reservation wait message as soon as the coupon is saved", async () => {
    vi.useFakeTimers();
    mockCouponsQuery.mockReturnValue({ data: { coupons: [coupon] } });
    render(<AccommodationDetailController {...createProps()} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(950);
    });
    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    expect(capturedScreenProps?.toast?.message).toBe(
      "쿠폰 확인이 끝난 뒤 예약을 진행해주세요.",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(getFirstCoupon().actionLabel).toBe("적용하기");
    expect(capturedScreenProps?.toast).toBeNull();
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("blocks quotes until confirmation and replaces the error with the latest notice", async () => {
    vi.useFakeTimers();
    mockIssueStatus.mockResolvedValue("SAVING");
    mockCouponsQuery.mockReturnValue({ data: { coupons: [coupon] } });
    render(<AccommodationDetailController {...createProps()} />);
    act(() => {
      void getReadyView().bookingCard.couponActions.handleIssueCoupon(
        getFirstCoupon(),
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2999);
    });
    expect(getFirstCoupon().actionLabel).toBe("처리 중");
    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    expect(mockStartReservation).not.toHaveBeenCalled();
    expect(capturedScreenProps?.toast).toEqual({
      message: "쿠폰 확인이 끝난 뒤 예약을 진행해주세요.",
      closeLabel: "오류 닫기",
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getFirstCoupon()).toMatchObject({
      actionLabel: "발급 완료",
      isActionEnabled: false,
    });
    expect(capturedScreenProps?.toast).toEqual({
      message: "쿠폰을 받았어요. 쿠폰함에 곧 표시됩니다",
      closeLabel: "알림 닫기",
    });
    act(() => capturedScreenProps?.onClearToast());
    expect(capturedScreenProps?.toast).toBeNull();
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("clears reservation busy state when the exact route lease changes", async () => {
    let resolveReservation!: (result: unknown) => void;
    const reservationPending = new Promise((resolve) => {
      resolveReservation = resolve;
    });
    let firstRouteCurrent = true;
    const initialProps = createProps({
      routeLease: { isCurrent: () => firstRouteCurrent },
    });
    mockStartReservation.mockReturnValue(reservationPending);
    const view = render(<AccommodationDetailController {...initialProps} />);

    act(() => getReadyView().bookingCard.bookingActions.onReserve());
    expect(getReadyView().bookingCard.bookingState.isReserving).toBe(true);

    firstRouteCurrent = false;
    view.rerender(
      <AccommodationDetailController
        {...initialProps}
        routeLease={{ isCurrent: () => true }}
      />,
    );

    await waitFor(() => {
      expect(getReadyView().bookingCard.bookingState.isReserving).toBe(false);
    });

    await act(async () => {
      resolveReservation({ status: "stale" });
      await reservationPending;
    });
    expect(getReadyView().bookingCard.bookingState.isReserving).toBe(false);
  });

  it("renders a coupon query failure and deliberately settles a claimed coupon intent", async () => {
    const completeClaim = vi.fn();
    mockCouponsQuery.mockReturnValue({
      data: undefined,
      error: { kind: "network" },
      errorUpdatedAt: 1,
      isError: true,
      isFetching: false,
    });

    render(
      <AccommodationDetailController
        {...createProps({
          authIntent: {
            claimed: {
              attemptId: 23,
              intent: {
                type: "coupon.issue",
                accommodationId: 7,
                couponId: 31,
              },
              isCurrent: () => true,
            },
            cancelPending: vi.fn(),
            completeClaim,
            request: vi.fn(() => true),
          },
        })}
      />,
    );

    await waitFor(() => expect(completeClaim).toHaveBeenCalledWith(23));
    expect(getReadyView().bookingCard.couponState.errorMessage).toBe(
      "네트워크 연결을 확인한 뒤 다시 시도해주세요.",
    );
    expect(mockIssueCoupon).not.toHaveBeenCalled();
  });

  it("does not abort or duplicate recently viewed recording for a date-only route replacement", async () => {
    let resolveRecord!: () => void;
    const recordPending = new Promise<void>((resolve) => {
      resolveRecord = resolve;
    });
    const recordRecentlyViewed = vi.fn().mockReturnValue(recordPending);
    const initialProps = createProps({ recordRecentlyViewed });
    const view = render(<AccommodationDetailController {...initialProps} />);

    await waitFor(() => expect(recordRecentlyViewed).toHaveBeenCalledTimes(1));
    const [, recordOptions] = getMockCall(
      recordRecentlyViewed,
      0,
      "recordRecentlyViewed",
    );
    if (!(recordOptions?.signal instanceof AbortSignal)) {
      throw new Error(
        "Expected recordRecentlyViewed to receive an AbortSignal",
      );
    }
    const signal = recordOptions.signal;

    view.rerender(
      <AccommodationDetailController
        {...initialProps}
        routeLease={{ isCurrent: () => true }}
      />,
    );

    expect(signal.aborted).toBe(false);
    expect(recordRecentlyViewed).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRecord();
      await recordPending;
    });
    expect(recordRecentlyViewed).toHaveBeenCalledTimes(1);
  });

  it("loads one review cursor at a time without retrying a failed cursor loop", async () => {
    const fetchNextPage = vi.fn().mockRejectedValue(new Error("page failed"));
    mockReviewsQuery.mockReturnValue({
      data: {
        pages: [
          {
            reviews: [],
            pageInfo: {
              currentSize: 6,
              hasNext: true,
              nextCursor: "cursor-2",
            },
          },
        ],
      },
      error: null,
      errorUpdatedAt: 0,
      fetchNextPage,
      hasNextPage: true,
      isError: false,
      isFetchingNextPage: false,
    });
    render(<AccommodationDetailController {...createProps()} />);

    act(() => getReadyView().reviews.onOpenReviews());
    expect(fetchNextPage).not.toHaveBeenCalled();
    await act(async () => getReadyView().reviewModal.onLoadMore());
    await waitFor(() =>
      expect(capturedScreenProps?.toast?.message).toBe(
        "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
      ),
    );
    expect(fetchNextPage).toHaveBeenCalledTimes(1);

    act(() => getReadyView().reviewModal.onClose());
    act(() => getReadyView().reviews.onOpenReviews());
    await act(async () => getReadyView().reviewModal.onLoadMore());
    expect(fetchNextPage).toHaveBeenCalledTimes(2);
  });

  it("shows a direct detail query error without mutation or redirect", () => {
    mockDetailQuery.mockReturnValue({
      data: undefined,
      error: { code: "A001" },
      isError: true,
      isLoading: false,
    });
    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state).toEqual({
      status: "terminal-error",
      message: "존재하지 않거나 삭제된 숙소입니다.",
    });
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("keeps network and server detail failures retryable through the query owner", () => {
    const refetch = vi.fn();
    mockDetailQuery.mockReturnValue({
      data: undefined,
      error: new AppError({
        code: "SERVER_ERROR",
        kind: "server",
        message: "Server unavailable",
        retryable: true,
        status: 503,
      }),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch,
    });
    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state.status).toBe("retryable-error");
    if (capturedScreenProps?.state.status !== "retryable-error") {
      throw new Error("Expected a retryable detail state");
    }

    act(
      () =>
        capturedScreenProps?.state.status === "retryable-error" &&
        capturedScreenProps.state.onRetry(),
    );
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(mockStartReservation).not.toHaveBeenCalled();
  });

  it("keeps cached detail content when a retryable background refresh fails", () => {
    const refetch = vi.fn();
    mockDetailQuery.mockReturnValue({
      data: accommodation,
      error: new AppError({
        code: "SERVER_ERROR",
        kind: "server",
        message: "Server unavailable",
        retryable: true,
        status: 503,
      }),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch,
    });

    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state.status).toBe("ready");
    expect(capturedScreenProps?.refreshError).toMatchObject({
      isRetrying: false,
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    act(() => capturedScreenProps?.refreshError?.onRetry());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("keeps non-retryable detail failures terminal", () => {
    mockDetailQuery.mockReturnValue({
      data: undefined,
      error: new AppError({
        code: "VALIDATION_ERROR",
        kind: "validation",
        message: "Invalid detail request",
        status: 422,
      }),
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state).toEqual({
      status: "terminal-error",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    expect(capturedScreenProps?.refreshError).toBeNull();
  });

  it("treats an HTTP 404 detail failure as terminal", () => {
    mockDetailQuery.mockReturnValue({
      data: undefined,
      error: { code: "HTTP_ERROR", kind: "http", status: 404 },
      isError: true,
      isLoading: false,
      refetch: vi.fn(),
    });
    render(<AccommodationDetailController {...createProps()} />);

    expect(capturedScreenProps?.state).toEqual({
      status: "terminal-error",
      message: "존재하지 않거나 삭제된 숙소입니다.",
    });
  });

  it("records a current authenticated detail at most once per controller scope", async () => {
    const props = createProps();
    const { rerender } = render(<AccommodationDetailController {...props} />);

    await waitFor(() =>
      expect(props.recordRecentlyViewed).toHaveBeenCalledTimes(1),
    );
    rerender(<AccommodationDetailController {...props} />);
    expect(props.recordRecentlyViewed).toHaveBeenCalledTimes(1);
  });
});
