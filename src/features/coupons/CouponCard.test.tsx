import { render, screen } from "@testing-library/react";
import type { MemberCoupon } from "./model/coupon";
import { CouponCard } from "./CouponCard";

const queriedAt = Date.parse("2026-12-31T15:30:00Z");
const coupon: MemberCoupon = {
  kind: "owned",
  id: 1,
  name: "새해 할인",
  description: null,
  status: "AVAILABLE",
  discountType: "FIXED_AMOUNT",
  discountValue: 10000,
  minPaymentPrice: null,
  maxDiscountAmount: null,
  usableFrom: "2026-12-31T15:00:00Z",
  usableUntil: "2027-01-01T14:59:59Z",
};

describe("CouponCard", () => {
  it.each([null, 0])(
    "shows only the fixed benefit for minimum %s, without actions",
    (minPaymentPrice) => {
      render(
        <CouponCard
          queriedAt={queriedAt}
          coupon={{ ...coupon, minPaymentPrice }}
        />,
      );
      expect(
        screen.getByRole("heading", { name: "새해 할인" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(`${coupon.discountValue.toLocaleString()}원 할인`),
      ).toBeInTheDocument();
      expect(screen.getByText("사용 가능")).toBeInTheDocument();
      expect(screen.queryByText(/이상|최대|미달/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(screen.getByText("오늘 만료 · 23:59:59")).toBeInTheDocument();
      expect(screen.getByText("2027-01-01 00:00")).toBeInTheDocument();
      expect(screen.getByText("2027-01-01 23:59:59")).toBeInTheDocument();
      expect(screen.getByText(/한국 시간/)).toBeInTheDocument();
    },
  );

  it("displays a capped percentage with the starting time and server status", () => {
    render(
      <CouponCard
        queriedAt={queriedAt}
        coupon={{
          ...coupon,
          status: "UPCOMING",
          usableFrom: "2027-01-01T01:30:00+09:00",
          discountType: "PERCENTAGE",
          discountValue: 15,
          minPaymentPrice: 80000,
          maxDiscountAmount: 20000,
        }}
      />,
    );
    expect(screen.getByText("15% 할인")).toBeInTheDocument();
    expect(screen.getByText(/80,000원 이상/)).toBeInTheDocument();
    expect(screen.getByText(/최대 20,000원/)).toBeInTheDocument();
    expect(screen.getByText("사용 예정")).toBeInTheDocument();
    expect(screen.getByText("2027-01-01 01:30")).toBeInTheDocument();
    expect(screen.queryByText(/오늘 만료/)).not.toBeInTheDocument();
  });

  it("emphasizes exclusive midnight at the end of the Korean day", () => {
    render(
      <CouponCard
        queriedAt={queriedAt}
        coupon={{ ...coupon, usableUntil: "2027-01-01T15:00:00Z" }}
      />,
    );
    expect(
      screen.getByText("오늘 만료 · 자정(다음 날 00:00)"),
    ).toBeInTheDocument();
    expect(screen.getByText("2027-01-02 00:00")).toBeInTheDocument();
    expect(screen.getByText(/직전까지/)).toBeInTheDocument();
  });

  it.each([
    ["AVAILABLE", "사용 가능", "2027-01-01T15:00:01Z"],
    ["AVAILABLE", "사용 가능", "2026-12-31T15:30:00Z"],
    ["USED", "사용 완료", "2026-12-31T15:20:00Z"],
    ["EXPIRED", "기간 만료", "2026-12-31T15:20:00Z"],
  ] as const)(
    "keeps %s without an expiry highlight at %s %s",
    (status, label, usableUntil) => {
      render(
        <CouponCard
          queriedAt={queriedAt}
          coupon={{ ...coupon, status, usableUntil }}
        />,
      );
      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.queryByText(/오늘 만료/)).not.toBeInTheDocument();
    },
  );
});
