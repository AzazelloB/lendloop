"use client";

import { SignInButton } from "@clerk/nextjs";
import { useAppShell } from "@/components/AppContext";
import { Button } from "@/components/Button";
import { CategoryLabel } from "@/components/CategoryLabel";
import { PagedList } from "@/components/PagedList";
import { TOOL_GRID_CLASS } from "@/components/PageFrame";
import { TOOLS_PER_PAGE } from "@/lib/pageSizes";
import type { PublicToolsPage } from "@/lib/publicTools";
import { usePagedQuery } from "@/lib/usePagedQuery";
import { api } from "../../convex/_generated/api";

export function PublicBoard({
  firstPage,
}: {
  firstPage: PublicToolsPage | null;
}) {
  const { viewer } = useAppShell();
  const live = usePagedQuery(
    api.tools.listPublic,
    viewer === "guest" ? {} : "skip",
    TOOLS_PER_PAGE,
  );
  const tools =
    live.isLoadingFirstPage && firstPage
      ? {
          ...live,
          items: firstPage.page,
          isLoadingFirstPage: false,
          canLoadMore: !firstPage.isDone,
        }
      : live;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="@container mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-10 pt-6">
          <h1 className="text-4xl font-semibold tracking-tight text-ink">
            Borrow what you need.
            <br />
            Lend what you don't.
          </h1>
          <SignInButton mode="modal">
            <Button variant="primary">Sign in to lend or borrow</Button>
          </SignInButton>
        </header>

        <h2 className="mb-3 text-sm font-semibold text-ink">Available tools</h2>
        <PagedList
          list={tools}
          empty="No available tools listed yet."
          gridClass={TOOL_GRID_CLASS}
          skeletonClass="h-20"
        >
          {(tool) => (
            <article
              key={tool._id}
              className="flex h-20 flex-col justify-center gap-1.5 rounded-xl border border-line-card bg-card px-4"
            >
              <h3
                title={tool.name}
                className="truncate text-base font-semibold tracking-tight text-ink"
              >
                {tool.name}
              </h3>
              <CategoryLabel category={tool.category} />
            </article>
          )}
        </PagedList>
      </div>
    </div>
  );
}
