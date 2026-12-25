import type { CouponCollectionWire } from "./contracts";
import { toCouponCollection } from "./mappers";

describe("coupon API mappers", () => {
  it("maps every coupon wire field and renames the collection boundary", () => {
    const wire: CouponCollectionWire = {
      infos: [
        {
          id: 9,
          name: "가을 할인",
          description: null,
          discount_type: "FIXED_AMOUNT",
          discount_value: 10000,
          min_payment_price: 50000,
          max_discount_amount: null,
          issue_start_at: "2026-08-31T15:00:00Z",
          issue_end_at: "2026-09-29T15:00:00Z",
          usable_from: "2026-08-31T15:00:00Z",
          usable_until: "2026-09-29T15:00:00Z",
          issuance_status: "OPEN",
          total_quantity: 100,
        },
      ],
    };

    expect(toCouponCollection(wire)).toEqual({
      coupons: [
        {
          id: 9,
          name: "가을 할인",
          description: null,
          discountType: "FIXED_AMOUNT",
          discountValue: 10000,
          minPaymentPrice: 50000,
          maxDiscountAmount: null,
          kind: "campaign",
          issueStartAt: "2026-08-31T15:00:00Z",
          issueEndAt: "2026-09-29T15:00:00Z",
          usableFrom: "2026-08-31T15:00:00Z",
          usableUntil: "2026-09-29T15:00:00Z",
          issuanceStatus: "OPEN",
          totalQuantity: 100,
        },
      ],
    });
  });
});
