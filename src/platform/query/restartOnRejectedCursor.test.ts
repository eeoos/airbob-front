import {
  QueryClientProvider,
  useInfiniteQuery,
  type QueryClient,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { AppError } from "../http/errors";
import { createQueryClient } from "./createQueryClient";
import { restartOnRejectedCursor } from "./restartOnRejectedCursor";

interface TestPage {
  readonly items: readonly string[];
  readonly nextCursor: string | null;
}

type FetchPage = (cursor: string | null) => Promise<TestPage>;

const rejectedCursor = () =>
  new AppError({
    kind: "validation",
    code: "C010",
    message: "invalid cursor",
    status: 400,
  });

const renderList = (fetchPage: FetchPage, client: QueryClient) => {
  const renderedStatuses: string[] = [];
  const view = renderHook(
    () => {
      const query = useInfiniteQuery({
        queryKey: ["list"],
        queryFn: restartOnRejectedCursor(
          ({ pageParam }: { readonly pageParam: string | null }) =>
            fetchPage(pageParam),
        ),
        initialPageParam: null as string | null,
        getNextPageParam: (page: TestPage) => page.nextCursor,
      });
      renderedStatuses.push(query.status);
      return query;
    },
    {
      wrapper: ({ children }: { readonly children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );

  return { ...view, renderedStatuses };
};

const withoutRetry = () =>
  createQueryClient({ defaultOptions: { queries: { retry: false } } });

const cursorsOf = (fetchPage: ReturnType<typeof vi.fn<FetchPage>>) =>
  fetchPage.mock.calls.map(([cursor]) => cursor);

describe("restartOnRejectedCursor", () => {
  it("starts the list over from its first page without retrying or rendering the rejected cursor as an error", async () => {
    const fetchPage = vi
      .fn<FetchPage>()
      .mockResolvedValueOnce({ items: ["a"], nextCursor: "old-cursor" })
      .mockRejectedValueOnce(rejectedCursor())
      .mockResolvedValueOnce({ items: ["a"], nextCursor: "new-cursor" })
      .mockResolvedValueOnce({ items: ["b"], nextCursor: null });
    // The production default retries a failed read once; the rejected cursor must not use it.
    const { result, renderedStatuses } = renderList(
      fetchPage,
      createQueryClient(),
    );
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(async () => {
      await result.current.fetchNextPage({ throwOnError: true });
    });
    await waitFor(() =>
      expect(result.current.data?.pages).toEqual([
        { items: ["a"], nextCursor: "new-cursor" },
      ]),
    );

    expect(cursorsOf(fetchPage)).toEqual([null, "old-cursor", null]);
    expect(result.current.error).toBeNull();
    expect(renderedStatuses).not.toContain("error");

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(fetchPage).toHaveBeenLastCalledWith("new-cursor");
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
  });

  it("surfaces the error instead of restarting the same list a second time", async () => {
    const fetchPage = vi
      .fn<FetchPage>()
      .mockImplementation((cursor) =>
        cursor === null
          ? Promise.resolve({ items: ["a"], nextCursor: "cursor" })
          : Promise.reject(rejectedCursor()),
      );
    const { result } = renderList(fetchPage, withoutRetry());
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    expect(result.current.error).toMatchObject({ code: "C010" });
    expect(result.current.data?.pages).toHaveLength(1);
    expect(cursorsOf(fetchPage)).toEqual([null, "cursor", null, "cursor"]);
  });

  it("keeps other failed next pages as errors with the loaded pages", async () => {
    const fetchPage = vi
      .fn<FetchPage>()
      .mockResolvedValueOnce({ items: ["a"], nextCursor: "cursor" })
      .mockRejectedValueOnce(
        new AppError({
          kind: "server",
          code: "C999",
          message: "failed",
          status: 500,
        }),
      );
    const { result } = renderList(fetchPage, withoutRetry());
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    expect(result.current.data?.pages).toHaveLength(1);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("does not restart a list whose first page is rejected", async () => {
    const fetchPage = vi.fn<FetchPage>().mockRejectedValue(rejectedCursor());
    const { result } = renderList(fetchPage, withoutRetry());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
