import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { refreshToolAvailability } from "./lib/availability";
import {
  buildOverdueReminderKey,
  daysBetweenIsoDates,
  isDemoEmail,
  isValidIsoDate,
} from "./lib/constants";
import { loadLoanPhase } from "./lib/loanActions";
import {
  automationEventTypeValidator,
  automationStatusValidator,
} from "./schema";

export const getLoanNotificationPayloadInternal = internalQuery({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned"),
      v.literal("request_cancelled"),
    ),
  },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return null;

    const [owner, borrower] = await Promise.all([
      ctx.db.get(loan.ownerId),
      ctx.db.get(loan.borrowerId),
    ]);
    const notifyOwner =
      args.eventType === "request_created" ||
      args.eventType === "request_cancelled";
    const recipient = notifyOwner ? owner : borrower;
    const actor = notifyOwner ? borrower : owner;
    // A deleted account has no email left to notify.
    if (!recipient?.email || !actor) return null;

    return {
      loanId: loan._id,
      eventType: args.eventType,
      toolName: loan.toolNameSnapshot,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientName: recipient.name,
      recipientEmail: recipient.email,
      actorName: actor.name,
    };
  },
});

export const getOverdueLoansInternal = internalQuery({
  args: { asOfDate: v.string() },
  handler: async (ctx, args) => {
    const overdueApproved = await ctx.db
      .query("loans")
      .withIndex("by_status_and_end_date", (q) =>
        q.eq("status", "approved").lt("endDate", args.asOfDate),
      )
      .collect();

    const results = [];
    for (const loan of overdueApproved) {
      if (loan.lastReminderDate === args.asOfDate) continue;
      if ((await loadLoanPhase(ctx, loan)) === "waiting") continue;

      const idempotencyKey = buildOverdueReminderKey(loan._id, args.asOfDate);
      const existingEvent = await ctx.db
        .query("automationEvents")
        .withIndex("by_idempotency_key", (q) =>
          q.eq("idempotencyKey", idempotencyKey),
        )
        .unique();
      if (existingEvent?.status === "sent") continue;

      const [borrower, owner] = await Promise.all([
        ctx.db.get(loan.borrowerId),
        ctx.db.get(loan.ownerId),
      ]);
      if (!borrower?.email || !owner || owner.deletedAt) continue;
      if (isDemoEmail(borrower.email)) continue;

      results.push({
        loanId: loan._id,
        toolName: loan.toolNameSnapshot,
        endDate: loan.endDate,
        daysOverdue: daysBetweenIsoDates(loan.endDate, args.asOfDate),
        borrowerName: borrower.name,
        borrowerEmail: borrower.email,
        lenderName: owner.name,
        reminderDate: args.asOfDate,
        idempotencyKey,
      });
    }

    return results;
  },
});

// Keyed on idempotencyKey so n8n retries never double-log reminders or double-increment reminderCount.
export const recordReminderStatusInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    reminderDate: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    channel: v.optional(v.string()),
    workflowExecutionId: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return { ok: false, reason: "loan_not_found" as const };

    const now = Date.now();
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      if (existing.status === "sent") return { ok: true, deduplicated: true };

      if (args.status === "sent") {
        await ctx.db.patch(existing._id, {
          status: "sent",
          summary: `Overdue reminder sent (${args.reminderDate})`,
          channel: args.channel ?? existing.channel ?? "email",
          workflowExecutionId:
            args.workflowExecutionId ?? existing.workflowExecutionId,
          errorMessage: undefined,
          updatedAt: now,
        });
        await ctx.db.patch(loan._id, {
          lastReminderSentAt: now,
          lastReminderDate: args.reminderDate,
          reminderCount: loan.reminderCount + 1,
          updatedAt: now,
        });
        return { ok: true, deduplicated: false, upgradedFromFailure: true };
      }

      await ctx.db.patch(existing._id, {
        errorMessage: args.errorMessage,
        workflowExecutionId:
          args.workflowExecutionId ?? existing.workflowExecutionId,
        updatedAt: now,
      });
      return { ok: true, deduplicated: true };
    }

    await ctx.db.insert("automationEvents", {
      loanId: loan._id,
      idempotencyKey: args.idempotencyKey,
      eventType: "overdue_reminder",
      status: args.status,
      summary:
        args.status === "sent"
          ? `Overdue reminder sent (${args.reminderDate})`
          : `Overdue reminder failed (${args.reminderDate})`,
      channel: args.channel ?? "email",
      workflowExecutionId: args.workflowExecutionId,
      errorMessage: args.errorMessage,
      createdAt: now,
      updatedAt: now,
    });

    if (args.status === "sent") {
      await ctx.db.patch(loan._id, {
        lastReminderSentAt: now,
        lastReminderDate: args.reminderDate,
        reminderCount: loan.reminderCount + 1,
        updatedAt: now,
      });
    }

    return { ok: true, deduplicated: false };
  },
});

export const recordAutomationEventInternal = internalMutation({
  args: {
    loanId: v.optional(v.id("loans")),
    idempotencyKey: v.string(),
    eventType: automationEventTypeValidator,
    status: automationStatusValidator,
    summary: v.string(),
    channel: v.optional(v.string()),
    workflowExecutionId: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: args.status,
        summary: args.summary,
        channel: args.channel ?? existing.channel,
        workflowExecutionId:
          args.workflowExecutionId ?? existing.workflowExecutionId,
        errorMessage: args.errorMessage,
        updatedAt: now,
      });
      return { ok: true, deduplicated: true };
    }

    await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      idempotencyKey: args.idempotencyKey,
      eventType: args.eventType,
      status: args.status,
      summary: args.summary,
      channel: args.channel,
      workflowExecutionId: args.workflowExecutionId,
      errorMessage: args.errorMessage,
      createdAt: now,
      updatedAt: now,
    });

    return { ok: true, deduplicated: false };
  },
});

export const backdateLoanForTestingInternal = internalMutation({
  args: { loanId: v.id("loans"), endDate: v.string() },
  handler: async (ctx, args) => {
    if (!isValidIsoDate(args.endDate)) {
      throw new ConvexError("endDate must be YYYY-MM-DD");
    }
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new ConvexError("Loan not found");
    let nextStart = loan.startDate;
    if (nextStart > args.endDate) {
      nextStart = args.endDate;
    }
    await ctx.db.patch(loan._id, {
      startDate: nextStart,
      endDate: args.endDate,
      lastReminderDate: undefined,
      updatedAt: Date.now(),
    });
    await refreshToolAvailability(ctx, loan.toolId);
    return {
      ok: true,
      loanId: loan._id,
      startDate: nextStart,
      endDate: args.endDate,
    };
  },
});
