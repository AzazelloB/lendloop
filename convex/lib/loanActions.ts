import { ConvexError } from "convex/values";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { logAudit } from "./audit";
import { listToolLoans, refreshToolAvailability } from "./availability";
import { todayUtcIsoDate } from "./constants";
import {
  findBlockingLoan,
  getLoanPhase,
  type LoanAction,
  type LoanActor,
  type LoanPhase,
  TRANSITIONS,
} from "./loanMachine";

export async function loadLoanPhase(
  ctx: QueryCtx | MutationCtx,
  loan: Doc<"loans">,
): Promise<LoanPhase> {
  const approved =
    loan.status === "approved"
      ? await listToolLoans(ctx, loan.toolId, "approved")
      : [];
  return getLoanPhase(loan, approved, Date.now());
}

export async function notifyLoanEvent(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  eventType: "request_created" | (typeof TRANSITIONS)[LoanAction]["event"],
) {
  await ctx.scheduler.runAfter(0, internal.notifications.dispatchLoanEvent, {
    loanId,
    eventType,
    idempotencyKey: `loan_event:${loanId}:${eventType}`,
  });
}

async function assertCanApprove(ctx: MutationCtx, loan: Doc<"loans">) {
  const tool = await ctx.db.get(loan.toolId);
  if (!tool || tool.isRemoved) {
    throw new ConvexError("Cannot approve a request for a removed tool.");
  }
  const now = Date.now();
  const blocking = findBlockingLoan(
    loan,
    await listToolLoans(ctx, loan.toolId, "approved"),
    now,
  );
  if (!blocking) return;
  throw new ConvexError(
    blocking.endDate < todayUtcIsoDate(now)
      ? "This tool has not been returned yet. Mark the current loan returned first."
      : `Date conflict: another loan is approved from ${blocking.startDate} to ${blocking.endDate}.`,
  );
}

// The only place a loan's status changes after it is created.
export async function applyLoanAction(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  action: LoanAction,
  actors: LoanActor[],
  actorId: Id<"users">,
) {
  const { from, by, to, event } = TRANSITIONS[action];
  if (!by.some((actor) => actors.includes(actor))) {
    throw new ConvexError(`Forbidden: you cannot ${action} this loan.`);
  }
  const phase = await loadLoanPhase(ctx, loan);
  if (!from.includes(phase)) {
    throw new ConvexError(`Cannot ${action} a loan that is ${phase}.`);
  }
  if (action === "approve") await assertCanApprove(ctx, loan);

  const now = Date.now();
  await ctx.db.patch(loan._id, {
    status: to,
    ...(to === "approved" && { approvedAt: now }),
    ...(to === "declined" && { declinedAt: now }),
    ...(to === "returned" && { returnedAt: now }),
    updatedAt: now,
  });
  if (loan.status === "approved" || to === "approved") {
    await refreshToolAvailability(ctx, loan.toolId);
  }
  await logAudit(ctx, { actorId, action, loanId: loan._id });
  await notifyLoanEvent(ctx, loan._id, event);
}
