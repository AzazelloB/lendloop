"use client";

import { Inbox, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CatalogTool, useAppShell } from "@/components/AppContext";
import { Avatar } from "@/components/Avatar";
import { BorrowForm } from "@/components/BorrowForm";
import { Button, IconButton } from "@/components/Button";
import { CategoryLabel } from "@/components/CategoryLabel";
import { RemoveTool } from "@/components/RemoveTool";
import { ToolForm } from "@/components/ToolForm";
import {
  AvailabilityLabel,
  ToolDescription,
  TrustedBadge,
} from "@/components/ToolMeta";
import { formatCondition } from "@/lib/format";

export type CardMode = "borrow" | "edit" | "remove";

export const TOOL_CARD_CLASS =
  "h-52 flex flex-col rounded-xl border border-line-card bg-card p-4";

export function ToolCard({
  tool,
  mode,
  onModeChange,
}: {
  tool: CatalogTool;
  mode: CardMode | null;
  onModeChange: (mode: CardMode | null) => void;
}) {
  const router = useRouter();
  const { me, notify } = useAppShell();
  const close = () => onModeChange(null);

  if (mode === "borrow" || mode === "edit") {
    return (
      <article className={TOOL_CARD_CLASS}>
        {mode === "edit" ? (
          <ToolForm tool={tool} onClose={close} />
        ) : (
          <BorrowForm
            tool={tool}
            onCancel={close}
            onSuccess={() => {
              notify("Borrow request sent.");
              router.push("/requests?view=mine");
            }}
          />
        )}
      </article>
    );
  }

  return (
    <article
      className={`${TOOL_CARD_CLASS} transition hover:border-line-strong`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          title={tool.name}
          className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-ink wrap-anywhere"
        >
          {tool.name}
        </h2>
        <AvailabilityLabel isLentOut={tool.isLentOut} />
      </div>

      <div className="mt-1.5 flex shrink-0 items-center gap-3 text-xs text-ink-muted">
        <CategoryLabel category={tool.category} />
        {formatCondition(tool.condition)}
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <ToolDescription text={tool.description} />
      </div>

      <div className="mt-3 flex h-8 shrink-0 items-center justify-between gap-2">
        {mode === "remove" ? (
          <RemoveTool tool={tool} onClose={close} />
        ) : (
          <>
            {tool.isOwner ? (
              <PendingRequests count={tool.pendingRequestCount} />
            ) : (
              <div className="flex min-w-0 items-center gap-2 text-sm text-ink-secondary">
                <Avatar name={tool.ownerName} />
                <span title={tool.ownerName} className="truncate">
                  {tool.ownerName}
                </span>
                {tool.ownerIsTrustedLender && <TrustedBadge />}
              </div>
            )}

            <div className="flex shrink-0 items-center gap-1">
              {(tool.isOwner || me?.role === "admin") && (
                <IconButton
                  label={`Remove ${tool.name}`}
                  onClick={() => onModeChange("remove")}
                  className="hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              )}
              {tool.isOwner ? (
                <Button onClick={() => onModeChange("edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
              ) : (
                <Button
                  variant={tool.isLentOut ? "secondary" : "primary"}
                  onClick={() => onModeChange("borrow")}
                >
                  {tool.isLentOut ? "Reserve" : "Borrow"}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function PendingRequests({ count }: { count: number }) {
  if (count === 0) {
    return <span className="truncate text-sm text-ink-muted">Your tool</span>;
  }
  return (
    <Link
      href="/requests"
      className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-amber-700 hover:underline dark:text-amber-300"
    >
      <Inbox className="h-4 w-4 shrink-0" />
      <span className="truncate">
        {count} {count === 1 ? "request" : "requests"}
      </span>
    </Link>
  );
}
