import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { todayUtcIsoDate } from "./constants";

export async function listToolLoans(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
  status: Doc<"loans">["status"],
) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", status),
    )
    .collect();
}

// Stored on the tool so catalog pages filter by index: a filter derived from loans would invalidate pagination cursors.
// Reservations that start later schedule another refresh for their start date.
export async function refreshToolAvailability(
  ctx: MutationCtx,
  toolId: Id<"tools">,
): Promise<void> {
  const today = todayUtcIsoDate();
  const approved = await listToolLoans(ctx, toolId, "approved");
  await ctx.db.patch(toolId, {
    isLentOut: approved.some((loan) => loan.startDate <= today),
  });

  const nextStart = approved
    .map((loan) => loan.startDate)
    .filter((startDate) => startDate > today)
    .sort()[0];
  if (nextStart) {
    await ctx.scheduler.runAt(
      Date.parse(`${nextStart}T00:00:00Z`),
      internal.tools.refreshAvailability,
      { toolId },
    );
  }
}
