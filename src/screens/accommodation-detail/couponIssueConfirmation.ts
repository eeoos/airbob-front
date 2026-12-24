import type {
  CouponIssueResult,
  CouponIssueStatus,
} from "../../features/accommodations/detail/public";

const waitForCheck = (delay: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, Math.ceil(delay));
    signal.addEventListener("abort", finish, { once: true });
  });

export const confirmCouponIssue = async ({
  confirmed,
  check,
  signal,
  isCurrent,
}: {
  confirmed: boolean;
  check: () => Promise<CouponIssueStatus>;
  signal: AbortSignal;
  isCurrent: () => boolean;
}): Promise<CouponIssueResult | "unresolved" | undefined> => {
  const startedAt = performance.now();
  let last: CouponIssueStatus | undefined;
  let sawSaving = false;

  if (signal.aborted || !isCurrent()) return;
  for (const offset of [1000, 3000]) {
    const remaining = startedAt + offset - performance.now();
    if (remaining > 0) await waitForCheck(remaining, signal);
    if (signal.aborted || !isCurrent()) return;
    last = await check().catch(() => undefined);
    if (signal.aborted || !isCurrent()) return;
    if (last === "SAVED") return "saved";
    if (last === "SAVING") sawSaving = true;
  }

  const received = confirmed ? last !== "NOT_ISSUED" : sawSaving;
  return received ? "received" : "unresolved";
};
