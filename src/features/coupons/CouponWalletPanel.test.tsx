import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CouponWalletPanel,
  type CouponWalletPanelProps,
} from "./CouponWalletPanel";

const notice = "방금 받은 쿠폰은 표시되기까지 시간이 걸릴 수 있어요.";
const empty = "현재 보유한 쿠폰이 없어요.";
const wallet: CouponWalletPanelProps = {
  filter: "CURRENT",
  onFilterChange: vi.fn(),
  coupons: [],
  queriedAt: 0,
  isLoading: false,
  isFetching: false,
  isRetrying: false,
  isError: false,
  feedbackAtTop: false,
  refresh: vi.fn(),
  hasNext: false,
  loadMore: vi.fn(),
  retry: vi.fn(),
};

describe("CouponWalletPanel", () => {
  it("keeps the delay notice through initial load, empty result and refresh", async () => {
    const { rerender } = render(
      <CouponWalletPanel {...wallet} isLoading isFetching />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("쿠폰을 불러오는 중");
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "새로고침" })).toBeDisabled();
    rerender(<CouponWalletPanel {...wallet} />);
    expect(screen.getByText(empty)).toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "새로고침" }));
    expect(wallet.refresh).toHaveBeenCalledOnce();
    rerender(<CouponWalletPanel {...wallet} isFetching />);
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "새로고침" })).toBeDisabled();
  });

  it("uses the history empty state only after a successful read", () => {
    render(<CouponWalletPanel {...wallet} filter="HISTORY" />);
    expect(
      screen.getByText("사용 완료하거나 만료된 쿠폰이 없어요."),
    ).toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
  });

  it("shows a retry instead of an empty result and stops observing after a failure", async () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let intersect!: () => void;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersect = () =>
            callback(
              [{ isIntersecting: true } as IntersectionObserverEntry],
              {} as IntersectionObserver,
            );
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    try {
      const { rerender } = render(<CouponWalletPanel {...wallet} hasNext />);
      expect(observe).toHaveBeenCalledOnce();
      act(() => intersect());
      expect(wallet.loadMore).toHaveBeenCalledOnce();
      rerender(<CouponWalletPanel {...wallet} hasNext isFetching />);
      expect(disconnect).toHaveBeenCalledOnce();
      rerender(<CouponWalletPanel {...wallet} hasNext isError />);
      expect(observe).toHaveBeenCalledOnce();
      expect(screen.queryByText(empty)).not.toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "쿠폰을 불러오지 못했어요.",
      );
      await userEvent.click(screen.getByRole("button", { name: "다시 시도" }));
      expect(wallet.retry).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
