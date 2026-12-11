import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { logAudit } from "./audit";
import { listToolLoans } from "./availability";
import { applyLoanAction, loadLoanPhase } from "./loanActions";
import { isHandedOver } from "./loanMachine";

export async function listOpenLoans(ctx: MutationCtx, toolId: Id<"tools">) {
  const loans = [
    ...(await listToolLoans(ctx, toolId, "approved")),
    ...(await listToolLoans(ctx, toolId, "pending")),
  ];
  return await Promise.all(
    loans.map(async (loan) => ({
      loan,
      handedOver: isHandedOver(await loadLoanPhase(ctx, loan)),
    })),
  );
}

// Soft-removal hides the listing immediately while keeping historical loans and automation logs auditable.
export async function removeListing(
  ctx: MutationCtx,
  tool: Doc<"tools">,
  actorId: Id<"users">,
) {
  for (const { loan, handedOver } of await listOpenLoans(ctx, tool._id)) {
    if (!handedOver) {
      await applyLoanAction(ctx, loan, "decline", ["owner"], actorId);
    }
  }
  const now = Date.now();
  await ctx.db.patch(tool._id, {
    isRemoved: true,
    removedAt: now,
    removedBy: actorId,
    updatedAt: now,
  });
  await logAudit(ctx, { actorId, action: "remove_tool", toolId: tool._id });
}
