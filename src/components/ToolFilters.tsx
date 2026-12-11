"use client";

import { Check } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryLabel";
import { FilterTab } from "@/components/FilterTab";
import { CATEGORY_OPTIONS } from "@/lib/format";
import { setQueryParams } from "@/lib/setQueryParams";
import type { ToolCategory } from "../../convex/lib/constants";

export function ToolFilters({
  category,
  availableOnly,
}: {
  category?: ToolCategory;
  availableOnly: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto">
      <FilterTab
        active={!category}
        onClick={() => setQueryParams({ category: null })}
      >
        All
      </FilterTab>
      {CATEGORY_OPTIONS.map((opt) => (
        <FilterTab
          key={opt.value}
          active={category === opt.value}
          onClick={() => setQueryParams({ category: opt.value })}
        >
          <CategoryIcon category={opt.value} />
          {opt.label}
        </FilterTab>
      ))}
      <label className="ml-auto inline-flex h-8 shrink-0 items-center gap-2 pl-3 text-xs font-medium text-ink-secondary cursor-pointer hover:text-ink">
        <input
          type="checkbox"
          checked={availableOnly}
          onChange={(e) =>
            setQueryParams({ available: e.target.checked ? "1" : null })
          }
          className="peer sr-only"
        />
        <span className="flex h-4 w-4 items-center justify-center rounded border border-line-strong text-transparent peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
          <Check className="h-3 w-3" />
        </span>
        Available only
      </label>
    </div>
  );
}
