import { formatCouponDiscount } from "./lib/couponRules";
import { displayTime } from "./lib/couponTime";
import type { MemberCoupon } from "./model/coupon";
import styles from "./CouponCard.module.css";

const statusLabels = {
  AVAILABLE: "사용 가능",
  UPCOMING: "사용 예정",
  USED: "사용 완료",
  EXPIRED: "기간 만료",
};

interface CouponCardProps {
  readonly coupon: MemberCoupon;
  readonly queriedAt: number;
}

function expiryLabel(coupon: MemberCoupon, queriedAt: number) {
  const end = Date.parse(coupon.usableUntil);
  if (coupon.status !== "AVAILABLE" || end <= queriedAt) return null;
  const today = displayTime(queriedAt).slice(0, 10);
  const midnight = Date.parse(today + "T00:00:00+09:00") + 24 * 60 * 60 * 1000;
  if (end > midnight) return null;
  return end === midnight
    ? "자정(다음 날 00:00)"
    : displayTime(end, true).slice(11);
}

export function CouponCard({ coupon, queriedAt }: CouponCardProps) {
  const expiry = expiryLabel(coupon, queriedAt);
  const conditions = [];
  if (coupon.minPaymentPrice !== null && coupon.minPaymentPrice > 0) {
    conditions.push(
      `${coupon.minPaymentPrice.toLocaleString("ko-KR")}원 이상 결제 시`,
    );
  }
  if (
    coupon.discountType === "PERCENTAGE" &&
    coupon.maxDiscountAmount !== null
  ) {
    conditions.push(
      `최대 ${coupon.maxDiscountAmount.toLocaleString("ko-KR")}원 할인`,
    );
  }

  return (
    <article className={styles.card}>
      <div className={styles.summary}>
        <strong className={styles.discount}>
          {formatCouponDiscount(coupon)}
        </strong>
        <span
          className={
            coupon.status === "AVAILABLE" ? styles.available : styles.status
          }
        >
          {statusLabels[coupon.status]}
        </span>
      </div>
      <h3 className={styles.name}>{coupon.name}</h3>
      {conditions.length > 0 && (
        <p className={styles.conditions}>{conditions.join(" · ")}</p>
      )}
      {expiry && (
        <strong className={styles.expiry}>오늘 만료 · {expiry}</strong>
      )}
      <div className={styles.period}>
        <p>사용 기간 (한국 시간) · 종료 시각 직전까지</p>
        <div className={styles.times}>
          <time dateTime={coupon.usableFrom}>
            {displayTime(coupon.usableFrom, true)}
          </time>
          {" ~ "}
          <time dateTime={coupon.usableUntil}>
            {displayTime(coupon.usableUntil, true)}
          </time>
        </div>
      </div>
    </article>
  );
}
