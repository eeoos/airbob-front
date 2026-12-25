type CouponDiscountTypeWire = "PERCENTAGE" | "FIXED_AMOUNT";

export interface CouponWire {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly discount_type: CouponDiscountTypeWire;
  readonly discount_value: number;
  readonly min_payment_price: number | null;
  readonly max_discount_amount: number | null;
  readonly issue_start_at: string;
  readonly issue_end_at: string;
  readonly usable_from: string;
  readonly usable_until: string;
  readonly issuance_status: "UPCOMING" | "OPEN" | "SOLD_OUT";
  readonly total_quantity: number | null;
}

export interface CouponCollectionWire {
  readonly infos: readonly CouponWire[];
}

export interface MemberCouponWire {
  readonly coupon_id: number;
  readonly name: string;
  readonly description: string | null;
  readonly discount_type: CouponDiscountTypeWire;
  readonly discount_value: number;
  readonly min_payment_price: number | null;
  readonly max_discount_amount: number | null;
  readonly usable_from: string;
  readonly usable_until: string;
  readonly status: "UPCOMING" | "AVAILABLE" | "USED" | "EXPIRED";
}

export interface MemberCouponCollectionWire {
  readonly infos: readonly MemberCouponWire[];
}

export interface WalletPageWire extends MemberCouponCollectionWire {
  readonly page_info: {
    readonly has_next: boolean;
    readonly next_cursor: string | null;
    readonly current_size: number;
  };
}
