"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useAppShell } from "@/components/AppContext";
import { PagedList } from "@/components/PagedList";
import { PageFrame, TOOL_GRID_CLASS } from "@/components/PageFrame";
import {
  type CardMode,
  TOOL_CARD_CLASS,
  ToolCard,
} from "@/components/ToolCard";
import { ToolFilters } from "@/components/ToolFilters";
import { ToolForm } from "@/components/ToolForm";
import { ViewTabs } from "@/components/ViewTabs";
import { TOOLS_PER_PAGE } from "@/lib/pageSizes";
import { setQueryParams } from "@/lib/setQueryParams";
import { usePagedQuery } from "@/lib/usePagedQuery";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { ToolCategory } from "../../convex/lib/constants";

export function ToolsView({
  mine = false,
  isCreating = false,
  availableOnly = false,
  category,
}: {
  mine?: boolean;
  isCreating?: boolean;
  availableOnly?: boolean;
  category?: ToolCategory;
}) {
  const { isAuthenticated, navCounts, allTools, myTools } = useAppShell();
  const [openCard, setOpenCard] = useState<{
    id: Id<"tools">;
    mode: CardMode;
  } | null>(null);

  const isFiltered = Boolean(category) || availableOnly;
  const filtered = usePagedQuery(
    api.tools.listCatalog,
    isAuthenticated && isFiltered ? { mine, category, availableOnly } : "skip",
    TOOLS_PER_PAGE,
  );
  const unfiltered = mine ? myTools : allTools;
  const list =
    isFiltered && !filtered.isLoadingFirstPage ? filtered : unfiltered;

  return (
    <PageFrame
      title={
        <ViewTabs
          active={mine ? "mine" : null}
          tabs={[
            { label: "All tools", value: null },
            { label: "My listings", value: "mine", count: navCounts?.listings },
          ]}
        />
      }
      toolbar={
        <ToolFilters category={category} availableOnly={availableOnly} />
      }
    >
      <PagedList
        list={list}
        empty="No tools match these filters."
        gridClass={TOOL_GRID_CLASS}
        skeletonClass="h-52"
        leading={
          mine &&
          (isCreating ? (
            <article className={TOOL_CARD_CLASS}>
              <ToolForm onClose={() => setQueryParams({ new: null })} />
            </article>
          ) : (
            <button
              type="button"
              onClick={() => setQueryParams({ new: "1" })}
              className="flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-medium text-ink-secondary transition hover:border-accent hover:text-ink cursor-pointer"
            >
              <Plus className="h-5 w-5" />
              List a tool
            </button>
          ))
        }
      >
        {(tool) => (
          <ToolCard
            key={tool._id}
            tool={tool}
            mode={openCard?.id === tool._id ? openCard.mode : null}
            onModeChange={(mode) => setOpenCard(mode && { id: tool._id, mode })}
          />
        )}
      </PagedList>
    </PageFrame>
  );
}
