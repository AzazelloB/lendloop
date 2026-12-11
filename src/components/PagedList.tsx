import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import type { PagedQuery } from "@/lib/usePagedQuery";

export function LoadMore({
  list,
}: {
  list: Pick<
    PagedQuery<unknown>,
    "canLoadMore" | "isLoading" | "isLoadingFirstPage" | "loadMore"
  >;
}) {
  if (!list.canLoadMore || list.isLoadingFirstPage) return null;
  return (
    <div className="mt-6 flex justify-center">
      <Button disabled={list.isLoading} onClick={list.loadMore}>
        Load more
      </Button>
    </div>
  );
}

export function SkeletonItems({ className }: { className: string }) {
  return ["a", "b", "c", "d", "e", "f"].map((key) => (
    <div
      key={key}
      className={`${className} rounded-xl border border-line-card bg-card animate-pulse`}
    />
  ));
}

export function PagedList<Item>({
  list,
  empty,
  gridClass,
  skeletonClass,
  leading,
  children,
}: {
  list: PagedQuery<Item>;
  empty: string;
  gridClass: string;
  skeletonClass: string;
  leading?: ReactNode;
  children: (item: Item) => ReactNode;
}) {
  if (
    !leading &&
    list.items.length === 0 &&
    !list.isLoadingFirstPage &&
    !list.canLoadMore
  ) {
    return <p className="py-16 text-center text-sm text-ink-muted">{empty}</p>;
  }

  return (
    <>
      <div className={gridClass}>
        {leading}
        {list.isLoadingFirstPage ? (
          <SkeletonItems className={skeletonClass} />
        ) : (
          list.items.map(children)
        )}
      </div>
      <LoadMore list={list} />
    </>
  );
}
