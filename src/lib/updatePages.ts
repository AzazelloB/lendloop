import type { OptimisticLocalStore } from "convex/browser";
import type { PaginatedQueryItem, PaginatedQueryReference } from "convex/react";

// Convex's own helper only matches one exact set of arguments: this covers every loaded filter of a query.
export function updatePages<Query extends PaginatedQueryReference>(
  store: OptimisticLocalStore,
  query: Query,
  update: (items: PaginatedQueryItem<Query>[]) => PaginatedQueryItem<Query>[],
) {
  for (const { args, value } of store.getAllQueries(query)) {
    if (value) {
      store.setQuery(query, args, { ...value, page: update(value.page) });
    }
  }
}
