import type { CouponCampaign, MemberCoupon } from "../model/coupon";
import { mergeCoupons } from "./couponRules";
import { toBookingCouponViewModel as toView } from "./bookingCouponViewModel";

const campaign: CouponCampaign = {
  kind: "campaign",
  id: 3,
  name: "만원 쿠폰",
  description: null,
  discountType: "FIXED_AMOUNT",
  discountValue: 10000,
  minPaymentPrice: 50000,
  maxDiscountAmount: null,
  issueStartAt: "2026-08-31T15:00:00Z",
  issueEndAt: "2026-09-09T15:00:00Z",
  issuanceStatus: "OPEN",
  usableFrom: "2026-08-31T15:00:00Z",
  usableUntil: "2026-09-29T15:00:00Z",
  totalQuantity: 10,
};
const owned: MemberCoupon = {
  ...campaign,
  kind: "owned",
  status: "AVAILABLE",
};
const options = {
  issuingCouponId: null,
  selectedCouponId: null,
  totalPrice: 200000,
};

describe("coupon display and action contracts", () => {
  it.each([
    "2026-12-31T15:00:00.123456Z",
    "2027-01-01T00:00:00.123456+09:00",
    "2026-12-31T07:00:00.123456-08:00",
  ])("displays the same Korean midnight across offsets: %s", (usableFrom) => {
    const view = toView({ ...owned, usableFrom }, options);
    expect(view.metadataLabel).toContain("사용 2027-01-01 00:00 ~");
    expect(view.metadataLabel).toContain("(한국 시간)");
  });

  it.each([
    ["OPEN", "발급받기", true],
    ["UPCOMING", "발급 예정", false],
    ["SOLD_OUT", "매진", false],
  ] as const)(
    "uses the %s campaign status instead of discount amount",
    (issuanceStatus, actionLabel, isActionEnabled) => {
      expect(
        toView(
          { ...campaign, issuanceStatus },
          { ...options, totalPrice: 0, selectedCouponId: 3 },
        ),
      ).toMatchObject({ actionLabel, isActionEnabled, isSelected: false });
    },
  );
  it.each([
    ["AVAILABLE", "적용하기", true],
    ["UPCOMING", "사용 예정", false],
    ["USED", "사용 완료", false],
    ["EXPIRED", "기간 만료", false],
  ] as const)(
    "uses the %s member status",
    (status, actionLabel, isActionEnabled) => {
      expect(toView({ ...owned, status }, options)).toMatchObject({
        actionLabel,
        isActionEnabled,
      });
    },
  );
  it.each([
    [200000, "적용하기", true],
    [40000, "금액 조건 미달", false],
  ] as const)(
    "shows a saved campaign as owned at %i",
    (totalPrice, actionLabel, isActionEnabled) => {
      const view = toView(campaign, {
        ...options,
        totalPrice,
        issueResults: new Map([[campaign.id, "saved"]]),
      });
      expect(view).toMatchObject({
        actionLabel,
        isActionEnabled,
        isSelected: false,
      });
      expect(view.metadataLabel).toContain("보유 쿠폰");
      expect(view.metadataLabel).not.toContain("발급 ");
    },
  );

  it("locks a received campaign until the server supplies its usage status", () => {
    const received = {
      ...options,
      issueResults: new Map([[campaign.id, "received"]] as const),
    };
    expect(toView(campaign, received)).toMatchObject({
      actionLabel: "발급 완료",
      isActionEnabled: false,
    });
    expect(toView(owned, received)).toMatchObject({
      actionLabel: "적용하기",
      isActionEnabled: true,
    });
    expect(toView({ ...owned, status: "USED" }, received)).toMatchObject({
      actionLabel: "사용 완료",
      isActionEnabled: false,
    });
  });

  it("disables all other coupon actions while confirming", () => {
    const pending = { ...options, issuingCouponId: campaign.id };
    expect(toView(campaign, pending)).toMatchObject({
      actionLabel: "처리 중",
      isActionEnabled: false,
    });
    expect(toView({ ...campaign, id: 4 }, pending).isActionEnabled).toBe(false);
    expect(toView({ ...owned, id: 5 }, pending).isActionEnabled).toBe(false);
  });

  it("applies a fixed discount at the minimum and never exceeds the stay price", () => {
    expect(toView(owned, { ...options, totalPrice: 50000 })).toMatchObject({
      discount: 10000,
      isActionEnabled: true,
      metadataLabel: expect.stringContaining(
        `${(10000).toLocaleString()}원 할인 · ${(50000).toLocaleString()}원 이상`,
      ),
    });
    expect(
      toView(
        { ...owned, minPaymentPrice: null },
        { ...options, totalPrice: 8000 },
      ).discount,
    ).toBe(8000);
  });

  it("preserves the discount cap and minimum amount when applying owned coupons", () => {
    const coupon = {
      ...owned,
      discountType: "PERCENTAGE" as const,
      discountValue: 15,
      maxDiscountAmount: 12000,
    };
    expect(toView(coupon, { ...options, totalPrice: 50009 })).toMatchObject({
      discount: 7501,
      metadataLabel: expect.stringContaining("15% 할인"),
    });
    expect(toView(coupon, { ...options, selectedCouponId: 3 })).toMatchObject({
      actionLabel: "적용 중",
      discount: 12000,
      isSelected: true,
    });
    expect(
      toView(coupon, { ...options, totalPrice: 40000, selectedCouponId: 3 }),
    ).toMatchObject({
      actionLabel: "금액 조건 미달",
      discount: 0,
      isActionEnabled: false,
      isSelected: false,
    });
  });
  it("keeps owned coupons after a campaign sells out or disappears and removes duplicate rows", () => {
    const ended = { ...owned, id: 99 };
    const rows = mergeCoupons(
      [{ ...campaign, issuanceStatus: "SOLD_OUT" }],
      [owned, ended],
    );
    expect(rows).toEqual([owned, ended]);
    expect(rows.map((item) => toView(item, options).isActionEnabled)).toEqual([
      true,
      true,
    ]);
  });
  it("converts UTC issuance and usage periods to Korean time", () => {
    const view = toView(campaign, options);
    expect(view.metadataLabel).not.toContain("남은 수량");
    expect(view.metadataLabel).toContain(
      "발급 2026-09-01 00:00 ~ 2026-09-10 00:00",
    );
    expect(view.metadataLabel).toContain(
      "사용 2026-09-01 00:00 ~ 2026-09-30 00:00 (한국 시간)",
    );
    expect(toView(owned, options).metadataLabel).not.toContain("남은 수량");
  });
});
