import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAppError } from "../../../platform/http/errors";
import {
  createSessionQueryMeta,
  type SessionQueryScope,
} from "../../../platform/query/sessionScope";
import { couponApi } from "../api/couponApi";
import {
  walletPageSize,
  type WalletFilter,
  type WalletPage,
} from "../model/coupon";

interface WalletList extends WalletPage {
  readonly recovered: boolean;
}

class FirstPageError extends Error {}
class NextPageError extends Error {}

async function readNext(
  filter: WalletFilter,
  list: WalletList,
  cursor: string,
  signal: AbortSignal,
): Promise<WalletList> {
  try {
    const page = await couponApi.getWalletPage(filter, { cursor, signal });
    return {
      coupons: [...list.coupons, ...page.coupons],
      nextCursor: page.nextCursor,
      recovered: list.recovered,
    };
  } catch (error) {
    signal.throwIfAborted();
    if (!isAppError(error) || error.status !== 400 || error.code !== "C010") {
      throw new NextPageError("Could not load the next coupon page.", {
        cause: error,
      });
    }
    if (list.recovered) throw error;
    const first = await couponApi.getWalletPage(filter, { signal });
    return { ...first, recovered: true };
  }
}

export function useCouponWallet(
  scope: SessionQueryScope,
  filter: WalletFilter,
) {
  const client = useQueryClient();
  const meta = createSessionQueryMeta(scope);
  const options = {
    queryKey: ["coupons", "wallet", meta, filter, walletPageSize] as const,
    meta,
    retry: false,
    networkMode: "always" as const,
    refetchOnReconnect: false,
  };
  const readFirst = async (signal: AbortSignal): Promise<WalletList> => ({
    ...(await couponApi.getWalletPage(filter, { signal })),
    recovered: false,
  });
  // 첫 페이지와 이어 읽기 모두 같은 목록을 갱신한다. 실패하면 마지막 성공 결과가 남는다.
  const query = useQuery<WalletList>({
    ...options,
    enabled: scope.subject !== null,
    queryFn: async ({ signal }) => {
      try {
        return await readFirst(signal);
      } catch (cause) {
        throw new FirstPageError("Could not load the first coupon page.", {
          cause,
        });
      }
    },
  });

  const refresh = () => {
    if (scope.subject !== null) void query.refetch({ cancelRefetch: false });
  };
  const readFromEnd = (mode: "next" | "restart") => {
    const list = query.data;
    const cursor = list?.nextCursor;
    if (
      !cursor ||
      query.isFetching ||
      client.getQueryData(options.queryKey) !== list
    )
      return;
    void client
      .fetchQuery({
        ...options,
        queryFn: ({ signal }) =>
          mode === "restart"
            ? readFirst(signal)
            : readNext(filter, list, cursor, signal),
      })
      .catch(() => {
        // 같은 키를 구독하는 useQuery가 실패 원인과 재시도 위치를 제공한다.
      });
  };

  const errorAtTop = query.error instanceof FirstPageError;
  return {
    coupons: query.data?.coupons ?? [],
    queriedAt: query.dataUpdatedAt,
    hasNext: Boolean(query.data?.nextCursor),
    isLoading: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    errorAtTop,
    loadMore: () => {
      if (!query.isError) readFromEnd("next");
    },
    retry: errorAtTop
      ? refresh
      : () =>
          readFromEnd(
            query.error instanceof NextPageError ? "next" : "restart",
          ),
    refresh,
  };
}
