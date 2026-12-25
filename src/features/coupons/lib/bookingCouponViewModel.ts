import type { Coupon, CouponIssueResult } from "../model/coupon";
import {
  calculateCouponDiscount,
  isCouponApplicable,
  formatCouponDiscount,
} from "./couponRules";

interface BookingCouponViewModelOptions {
  issueResults?: ReadonlyMap<number, CouponIssueResult>;
  issuingCouponId: number | null;
  selectedCouponId: number | null;
  totalPrice: number;
}

const couponTimeFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const displayTime = (instant: string): string => {
  const parts = Object.fromEntries(
    couponTimeFormatter
      .formatToParts(new Date(instant))
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

const getCouponActionLabel = (
  coupon: Coupon,
  isSelected: boolean,
  isIssuing: boolean,
  isApplicable: boolean,
  result: CouponIssueResult | undefined,
): string => {
  if (isIssuing) return "처리 중";
  if (isSelected) return "적용 중";
  if (result === "received") return "발급 완료";
  const applyLabel = isApplicable ? "적용하기" : "금액 조건 미달";
  if (coupon.kind === "campaign") {
    if (result === "saved") return applyLabel;
    return { OPEN: "발급받기", UPCOMING: "발급 예정", SOLD_OUT: "매진" }[
      coupon.issuanceStatus
    ];
  }
  return {
    AVAILABLE: applyLabel,
    UPCOMING: "사용 예정",
    USED: "사용 완료",
    EXPIRED: "기간 만료",
  }[coupon.status];
};

const getCouponMetadataLabel = (coupon: Coupon, saved: boolean): string => {
  const metadata = [formatCouponDiscount(coupon)];

  if (coupon.minPaymentPrice !== null) {
    metadata.push(`${coupon.minPaymentPrice.toLocaleString()}원 이상`);
  }

  metadata.push(coupon.kind === "owned" || saved ? "보유 쿠폰" : "발급 쿠폰");

  if (coupon.kind === "campaign" && !saved) {
    metadata.push(
      `발급 ${displayTime(coupon.issueStartAt)} ~ ${displayTime(coupon.issueEndAt)}`,
    );
  }
  metadata.push(
    `사용 ${displayTime(coupon.usableFrom)} ~ ${displayTime(coupon.usableUntil)} (한국 시간)`,
  );
  return metadata.join(" · ");
};

export const toBookingCouponViewModel = (
  coupon: Coupon,
  {
    issueResults,
    issuingCouponId,
    selectedCouponId,
    totalPrice,
  }: BookingCouponViewModelOptions,
) => {
  const discount = calculateCouponDiscount(coupon, totalPrice);
  const result =
    coupon.kind === "campaign" ? issueResults?.get(coupon.id) : undefined;
  const isApplicable =
    result === "saved" ? discount > 0 : isCouponApplicable(coupon, totalPrice);
  const canIssue =
    coupon.kind === "campaign" && !result && coupon.issuanceStatus === "OPEN";
  const isActionEnabled =
    issuingCouponId === null && (canIssue || isApplicable);
  const isSelected = selectedCouponId === coupon.id && isApplicable;
  const isIssuing = issuingCouponId === coupon.id;

  return {
    actionLabel: getCouponActionLabel(
      coupon,
      isSelected,
      isIssuing,
      isApplicable,
      result,
    ),
    discount,
    id: coupon.id,
    isActionEnabled,
    isIssuing,
    isSelected,
    metadataLabel: getCouponMetadataLabel(coupon, result === "saved"),
    name: coupon.name,
  };
};

export const toBookingCouponViewModels = (
  coupons: readonly Coupon[],
  options: BookingCouponViewModelOptions,
) => coupons.map((coupon) => toBookingCouponViewModel(coupon, options));
