"use client";

import { useSearchParams } from "next/navigation";
import { ToolsView } from "@/components/ToolsView";
import { CATEGORY_OPTIONS } from "@/lib/format";

export function MemberTools() {
  const searchParams = useSearchParams();

  return (
    <ToolsView
      mine={searchParams.get("view") === "mine"}
      isCreating={searchParams.get("new") === "1"}
      availableOnly={searchParams.get("available") === "1"}
      category={
        CATEGORY_OPTIONS.find(
          (opt) => opt.value === searchParams.get("category"),
        )?.value
      }
    />
  );
}
