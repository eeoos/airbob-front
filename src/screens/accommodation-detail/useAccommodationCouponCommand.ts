import { useCallback, useEffect, useRef, useState } from "react";
import {
  accommodationCouponApi,
  calculateAccommodationCouponDiscount,
  isAccommodationCouponApplicable,
  type AccommodationCoupon,
  type AccommodationDetailQueryOptions,
  type AccommodationMemberCouponCollection,
  type CouponIssueResult,
} from "../../features/accommodations/detail/public";
import type {
  BookingTransactionRouteLease,
  BookingTransactionSessionPort,
} from "../../workflows/booking-payment/transaction/booking";
import {
  couponIssuePendingMessage,
  getAccommodationErrorCode,
  getAccommodationErrorKind,
  toAccommodationErrorMessage,
} from "./accommodationDetailErrors";
import { confirmCouponIssue } from "./couponIssueConfirmation";

interface UseAccommodationCouponCommandOptions {
  readonly accommodationId: number | null;
  readonly isAuthenticated: boolean;
  readonly isCurrentAccommodationPath: () => boolean;
  readonly onError: (message: string | null) => void;
  readonly onNotice: (message: string) => void;
  readonly requestAuthentication: (couponId: number) => void;
  readonly routeLease: BookingTransactionRouteLease;
  readonly session: BookingTransactionSessionPort;
  readonly scope: AccommodationDetailQueryOptions["scope"];
  readonly totalPrice: number;
  readonly refreshMyCoupons: () => Promise<AccommodationMemberCouponCollection>;
  readonly refreshCampaigns: () => void;
}

const requestCouponIssue = async (couponId: number, signal: AbortSignal) => {
  try {
    await accommodationCouponApi.issue(couponId, { signal });
  } catch (error) {
    const code = getAccommodationErrorCode(error);
    const kind = getAccommodationErrorKind(error);
    if (code === "CP003") return { confirmed: true };
    if (
      code === "CP012" ||
      (kind !== "network" && kind !== "timeout" && kind !== "server")
    )
      throw error;
    return {
      confirmed: false,
      failureMessage:
        code === "CP015" ? null : toAccommodationErrorMessage(error),
    };
  }
  return { confirmed: true };
};

export const useAccommodationCouponCommand = ({
  accommodationId,
  isAuthenticated,
  isCurrentAccommodationPath,
  onError,
  onNotice,
  requestAuthentication,
  routeLease,
  session,
  scope,
  totalPrice,
  refreshMyCoupons,
  refreshCampaigns,
}: UseAccommodationCouponCommandOptions) => {
  const [issuingCouponId, setIssuingCouponId] = useState<number | null>(null);
  const [selection, setSelection] = useState<{
    id: number;
    scope: AccommodationDetailQueryOptions["scope"];
  } | null>(null);
  const [issueResults, setIssueResults] = useState<
    ReadonlyMap<number, CouponIssueResult>
  >(() => new Map());
  const activeRef = useRef<{
    controller: AbortController;
    issuing: boolean;
  } | null>(null);
  const selectedCouponId =
    isAuthenticated &&
    selection?.scope.subject === scope.subject &&
    selection.scope.epoch === scope.epoch
      ? selection.id
      : null;

  useEffect(() => {
    setIssueResults((current) => (current.size ? new Map() : current));
    setIssuingCouponId(null);
    setSelection(null);
    return () => {
      activeRef.current?.controller.abort();
      activeRef.current = null;
    };
  }, [accommodationId, scope.subject, scope.epoch]);

  useEffect(() => {
    // Only applying a coupon depends on the stay dates and price.
    setSelection(null);
    if (activeRef.current && !activeRef.current.issuing) {
      activeRef.current.controller.abort();
      activeRef.current = null;
      setIssuingCouponId(null);
    }
  }, [routeLease]);

  const clearSelectedCoupon = useCallback(() => setSelection(null), []);

  const issueCoupon = useCallback(
    async (coupon: AccommodationCoupon, resumed = false) => {
      const result =
        coupon.kind === "campaign" ? issueResults.get(coupon.id) : undefined;
      const issuing = coupon.kind === "campaign" && !result;
      if (
        accommodationId === null ||
        coupon.id < 1 ||
        activeRef.current ||
        !routeLease.isCurrent() ||
        result === "received" ||
        (issuing && coupon.issuanceStatus !== "OPEN") ||
        (result === "saved" &&
          calculateAccommodationCouponDiscount(coupon, totalPrice) <= 0) ||
        (coupon.kind === "owned" &&
          !isAccommodationCouponApplicable(coupon, totalPrice))
      )
        return;

      const capturedSession = session.captureAuthenticatedSession();
      if (!capturedSession) {
        if (!resumed) requestAuthentication(coupon.id);
        return;
      }

      const controller = new AbortController();
      activeRef.current = { controller, issuing };
      setIssuingCouponId(coupon.id);
      onError(null);
      const isCurrent = () =>
        !controller.signal.aborted &&
        (issuing ? isCurrentAccommodationPath() : routeLease.isCurrent()) &&
        session.isCurrentSession(capturedSession);
      const clearMatchingSelection = () =>
        setSelection((current) => (current?.id === coupon.id ? null : current));

      try {
        if (issuing) {
          const { signal } = controller;
          const { confirmed, failureMessage } = await requestCouponIssue(
            coupon.id,
            signal,
          );
          const outcome = await confirmCouponIssue({
            confirmed,
            check: () =>
              accommodationCouponApi.getIssueStatus(coupon.id, { signal }),
            signal,
            isCurrent,
          });
          if (!outcome || !isCurrent()) {
            if (!signal.aborted && session.isCurrentSession(capturedSession))
              void refreshMyCoupons().catch(() => undefined);
            return;
          }
          if (outcome === "unresolved") {
            if (failureMessage) onError(failureMessage);
            else onNotice(couponIssuePendingMessage);
            return;
          }
          setIssueResults((current) =>
            new Map(current).set(coupon.id, outcome),
          );
          if (outcome === "received")
            onNotice("쿠폰을 받았어요. 쿠폰함에 곧 표시됩니다");
          return;
        }

        const owned = await refreshMyCoupons();
        if (!isCurrent()) return;
        const currentCoupon = owned.coupons.find(
          (item) => item.id === coupon.id,
        );
        if (
          currentCoupon &&
          isAccommodationCouponApplicable(currentCoupon, totalPrice)
        ) {
          setSelection({ id: coupon.id, scope });
        } else {
          clearMatchingSelection();
          onError(
            "쿠폰은 보유 목록에서 확인할 수 있습니다. 현재 예약에 적용할 수 있는 상태와 금액인지 확인해주세요.",
          );
        }
      } catch (error) {
        if (!isCurrent()) return;
        const code = getAccommodationErrorCode(error);
        if (
          issuing &&
          code &&
          ["CP001", "CP002", "CP005", "CP012"].includes(code)
        ) {
          refreshCampaigns();
          if (issueResults.size > 0)
            void refreshMyCoupons().catch(() => undefined);
        }
        clearMatchingSelection();
        onError(toAccommodationErrorMessage(error));
      } finally {
        if (activeRef.current?.controller === controller) {
          activeRef.current = null;
          setIssuingCouponId(null);
        }
      }
    },
    [
      accommodationId,
      isCurrentAccommodationPath,
      issueResults,
      onError,
      onNotice,
      requestAuthentication,
      routeLease,
      session,
      scope,
      totalPrice,
      refreshMyCoupons,
      refreshCampaigns,
    ],
  );

  return {
    issueCoupon,
    issueResults,
    issuingCouponId,
    selectedCouponId,
    clearSelectedCoupon,
  };
};
