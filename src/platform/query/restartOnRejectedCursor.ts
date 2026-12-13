import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { isAppError } from "../http/errors";

const REJECTED_CURSOR_CODE = "C010";

const restartedLists = new WeakSet<object>();

interface CursorListFetchContext {
  readonly client: QueryClient;
  readonly pageParam: unknown;
  readonly queryKey: QueryKey;
}

/**
 * Wraps the page fetch of a cursor list. A cursor the backend no longer accepts (400/C010) cannot
 * load the next page, so the list starts over from its first page instead of failing: the reset
 * replaces the fetch that carried the cursor, and the list never enters an error state.
 *
 * A list restarts once. If the cursor of its reloaded first page is rejected as well, the error is
 * surfaced instead of reloading in a loop.
 */
export const restartOnRejectedCursor =
  <TContext, TPage>(fetchPage: (context: TContext) => TPage | Promise<TPage>) =>
  async (context: TContext & CursorListFetchContext): Promise<TPage> => {
    try {
      return await fetchPage(context);
    } catch (error) {
      if (
        isAppError(error) &&
        error.code === REJECTED_CURSOR_CODE &&
        context.pageParam !== null &&
        context.pageParam !== undefined
      ) {
        const list = { queryKey: context.queryKey, exact: true };
        const query = context.client.getQueryCache().find(list);

        if (query && !restartedLists.has(query)) {
          restartedLists.add(query);
          void context.client.resetQueries(list);
        }
      }

      throw error;
    }
  };
