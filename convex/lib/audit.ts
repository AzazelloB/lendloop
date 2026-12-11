import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

// Stores IDs only, so erasing a member also removes their name from the log.
export async function logAudit(
  ctx: MutationCtx,
  event: Omit<Doc<"auditEvents">, "_id" | "_creationTime" | "createdAt">,
): Promise<Id<"auditEvents">> {
  return await ctx.db.insert("auditEvents", {
    ...event,
    createdAt: Date.now(),
  });
}
