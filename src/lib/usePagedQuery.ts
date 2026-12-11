"use client";

import {
  type PaginatedQueryArgs,
  type PaginatedQueryReference,
  usePaginatedQuery,
} from "convex/react";
import { useRef } from "react";

// Keeps showing the previous results while new filters load, so switching filters never flashes a skeleton.
export function usePagedQuery<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query> | "skip",
  pageSize: number,
) {
  const current = usePaginatedQuery(query, args, {
    initialNumItems: pageSize,
  });
  const settled = useRef(current);
  if (args === "skip" || current.status !== "LoadingFirstPage") {
    settled.current = current;
  }

  return {
    items: settled.current.results,
    isLoadingFirstPage: settled.current.status === "LoadingFirstPage",
    isLoading: current.isLoading,
    canLoadMore: settled.current.status !== "Exhausted",
    loadMore: () => current.loadMore(pageSize),
  };
}

export type PagedQuery<Item> = Omit<
  ReturnType<typeof usePagedQuery>,
  "items"
> & { items: Item[] };
