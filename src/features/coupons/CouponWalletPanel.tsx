import { useIntersectionLoadMore } from "../../shared/lib/useIntersectionLoadMore";
import { requireCssModuleClass } from "../../shared/styles/requireCssModuleClass";
import { Button, stateViewRecipes } from "../../shared/ui";
import { Tabs } from "../../shared/ui/Tabs/Tabs";
import { CouponCard } from "./CouponCard";
import type { MemberCoupon, WalletFilter } from "./model/coupon";
import styles from "./CouponWalletPanel.module.css";

export interface CouponWalletPanelProps {
  readonly coupons: readonly MemberCoupon[];
  readonly queriedAt: number;
  readonly filter: WalletFilter;
  readonly isLoading: boolean;
  readonly isFetching: boolean;
  readonly isError: boolean;
  readonly errorAtTop: boolean;
  readonly hasNext: boolean;
  readonly loadMore: () => void;
  readonly retry: () => void;
  readonly refresh: () => void;
  readonly onFilterChange: (filter: WalletFilter) => void;
}

export function CouponWalletPanel({
  coupons,
  queriedAt,
  filter,
  isLoading,
  isFetching,
  isError,
  errorAtTop,
  refresh,
  hasNext,
  loadMore,
  retry,
  onFilterChange,
}: CouponWalletPanelProps) {
  const loadMoreRef = useIntersectionLoadMore({
    disabled: isError,
    isLoading: isFetching,
    hasNext,
    onLoadMore: loadMore,
    rootMargin: "200px 0px",
  });
  const failure = isError && !isFetching && (
    <div className={styles.error} {...stateViewRecipes.retryableError}>
      <p>쿠폰을 불러오지 못했어요.</p>
      <Button variant="secondary" onClick={retry}>
        다시 시도
      </Button>
    </div>
  );
  return (
    <section>
      <div className={styles.header}>
        <h2 className={styles.title}>쿠폰함</h2>
        <Button variant="secondary" disabled={isFetching} onClick={refresh}>
          새로고침
        </Button>
      </div>
      <Tabs<WalletFilter>
        ariaLabel="쿠폰 상태"
        tabClassName={requireCssModuleClass(styles.tab)}
        selectedTabClassName={requireCssModuleClass(styles.selected)}
        items={[
          { value: "CURRENT", label: "보유 쿠폰" },
          { value: "HISTORY", label: "사용 완료·만료" },
        ]}
        value={filter}
        onValueChange={onFilterChange}
      />
      {filter === "CURRENT" && (
        <p className={styles.notice}>
          방금 받은 쿠폰은 표시되기까지 시간이 걸릴 수 있어요.
        </p>
      )}
      {errorAtTop && failure}
      <div className={styles.cards}>
        {coupons.map((coupon) => (
          <CouponCard key={coupon.id} coupon={coupon} queriedAt={queriedAt} />
        ))}
      </div>
      {isFetching && (
        <p className={styles.message} {...stateViewRecipes.loading}>
          {isLoading
            ? "쿠폰을 불러오는 중입니다."
            : "쿠폰 목록을 갱신하는 중입니다."}
        </p>
      )}
      {!isLoading && !isFetching && !isError && coupons.length === 0 && (
        <p className={styles.message} {...stateViewRecipes.empty}>
          {filter === "CURRENT"
            ? "현재 보유한 쿠폰이 없어요."
            : "사용 완료하거나 만료된 쿠폰이 없어요."}
        </p>
      )}
      {!errorAtTop && failure}
      {hasNext && (
        <div className={styles.end} ref={loadMoreRef} aria-hidden="true" />
      )}
    </section>
  );
}
