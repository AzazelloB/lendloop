import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { refreshToolAvailability } from "./lib/availability";
import { buildOverdueReminderKey } from "./lib/constants";
import {
  SEED_LOANS,
  SEED_NEIGHBORS,
  SEED_TOOLS,
  type SeedPerson,
} from "./lib/seedData";

const DAY_MS = 24 * 60 * 60 * 1000;

type EventType = Doc<"automationEvents">["eventType"];

const STATUS_EVENTS: Record<Doc<"loans">["status"], EventType[]> = {
  pending: ["request_created"],
  declined: ["request_created", "request_declined"],
  cancelled: ["request_created", "request_cancelled"],
  approved: ["request_created", "request_approved"],
  returned: ["request_created", "request_approved", "loan_returned"],
};

const SENT_SUMMARY: Partial<Record<EventType, string>> = {
  request_created: "Request notification sent to lender",
  request_approved: "Approval notification sent to borrower",
  request_declined: "Decline notification sent to borrower",
  request_cancelled: "Cancellation notification sent to lender",
  loan_returned: "Return confirmation sent to borrower",
};

function isoDay(now: number, offsetDays: number): string {
  return new Date(now + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

async function upsertNeighbors(
  ctx: MutationCtx,
  now: number,
  gmailLocalPart: string | undefined,
) {
  const ids = {} as Record<SeedPerson, Id<"users">>;
  for (const [key, profile] of Object.entries(SEED_NEIGHBORS)) {
    const clerkId = `seed_neighbor_${key}`;
    const fields = {
      ...profile,
      email: gmailLocalPart
        ? `${gmailLocalPart}+${key}@gmail.com`
        : `${key}@lendloop.example.com`,
      updatedAt: now,
    };
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, fields);
    ids[key as SeedPerson] =
      existing?._id ??
      (await ctx.db.insert("users", {
        ...fields,
        clerkId,
        createdAt: now - 90 * DAY_MS,
      }));
  }
  return ids;
}

async function clearDemoData(
  ctx: MutationCtx,
  neighborIds: Set<Id<"users">>,
  meId: Id<"users">,
) {
  for (const loan of await ctx.db.query("loans").collect()) {
    if (!neighborIds.has(loan.ownerId) && !neighborIds.has(loan.borrowerId)) {
      continue;
    }
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .collect();
    for (const event of events) await ctx.db.delete(event._id);
    await ctx.db.delete(loan._id);
  }

  const myDemoTools = new Set(
    SEED_TOOLS.filter((t) => t.owner === "me").map((t) => t.name),
  );
  for (const tool of await ctx.db.query("tools").collect()) {
    const isMyDemoTool = tool.ownerId === meId && myDemoTools.has(tool.name);
    if (neighborIds.has(tool.ownerId) || isMyDemoTool) {
      await ctx.db.delete(tool._id);
    }
  }

  for (const event of await ctx.db.query("auditEvents").collect()) {
    const { actorId, memberId, loanId, toolId } = event;
    const isDemoEvent =
      neighborIds.has(actorId) ||
      (memberId && neighborIds.has(memberId)) ||
      (loanId && !(await ctx.db.get(loanId))) ||
      (toolId && !(await ctx.db.get(toolId)));
    if (isDemoEvent) await ctx.db.delete(event._id);
  }
}

async function insertLoan(
  ctx: MutationCtx,
  now: number,
  seed: (typeof SEED_LOANS)[number],
  tool: Doc<"tools">,
  borrowerId: Id<"users">,
) {
  const at = (daysAgo: number) => now - daysAgo * DAY_MS;
  const requestedAt = at(seed.requestedDaysAgo);
  const decidedAt = requestedAt + 0.05 * DAY_MS;
  const returnedAt = at(-seed.end);
  const sentReminders = (seed.reminders ?? []).filter(
    (r) => r.status === "sent",
  );
  const lastReminder = sentReminders.at(-1);

  const loanId = await ctx.db.insert("loans", {
    toolId: tool._id,
    toolNameSnapshot: tool.name,
    ownerId: tool.ownerId,
    borrowerId,
    startDate: isoDay(now, seed.start),
    endDate: isoDay(now, seed.end),
    status: seed.status,
    approvedAt:
      seed.status === "approved" || seed.status === "returned"
        ? decidedAt
        : undefined,
    declinedAt: seed.status === "declined" ? decidedAt : undefined,
    returnedAt: seed.status === "returned" ? returnedAt : undefined,
    lastReminderSentAt: lastReminder && at(lastReminder.daysAgo),
    lastReminderDate: lastReminder && isoDay(now, -lastReminder.daysAgo),
    reminderCount: sentReminders.length,
    createdAt: requestedAt,
    updatedAt: requestedAt,
  });

  const logEvent = (
    event: Pick<
      Doc<"automationEvents">,
      "eventType" | "status" | "summary" | "idempotencyKey"
    > & { errorMessage?: string },
    timestamp: number,
  ) =>
    ctx.db.insert("automationEvents", {
      ...event,
      loanId,
      channel: "email",
      createdAt: timestamp,
      updatedAt: timestamp,
    });

  const eventTypes = STATUS_EVENTS[seed.status];
  for (const [index, eventType] of eventTypes.entries()) {
    const isLatest = index === eventTypes.length - 1;
    const status = (isLatest && seed.notification) || "sent";
    await logEvent(
      {
        eventType,
        status,
        idempotencyKey: `seed_event:${loanId}:${eventType}`,
        summary:
          status === "failed"
            ? "Notification delivery failed after retries"
            : status === "skipped"
              ? "Notification skipped (n8n webhook env vars not configured)"
              : (SENT_SUMMARY[eventType] ?? eventType),
        errorMessage:
          status === "failed" ? "n8n webhook returned HTTP 503" : undefined,
      },
      eventType === "loan_returned"
        ? returnedAt
        : index === 0
          ? requestedAt
          : decidedAt,
    );
  }

  const logDecision = (
    action: Doc<"auditEvents">["action"],
    actorId: Id<"users">,
    createdAt: number,
  ) => ctx.db.insert("auditEvents", { action, actorId, loanId, createdAt });
  if (seed.status === "declined") {
    await logDecision("decline", tool.ownerId, decidedAt);
  } else if (seed.status === "cancelled") {
    await logDecision("cancel", borrowerId, decidedAt);
  } else if (seed.status !== "pending") {
    await logDecision("approve", tool.ownerId, decidedAt);
  }
  if (seed.status === "returned") {
    await logDecision("return", tool.ownerId, returnedAt);
  }

  for (const reminder of seed.reminders ?? []) {
    const date = isoDay(now, -reminder.daysAgo);
    await logEvent(
      {
        eventType: "overdue_reminder",
        status: reminder.status,
        idempotencyKey: buildOverdueReminderKey(loanId, date),
        summary: `Overdue reminder ${reminder.status} (${date})`,
        errorMessage:
          reminder.status === "failed"
            ? "Gmail: daily sending quota exceeded"
            : undefined,
      },
      at(reminder.daysAgo),
    );
  }

  if (seed.workflowError) {
    await logEvent(
      {
        eventType: "workflow_error",
        status: "failed",
        idempotencyKey: `seed_event:${loanId}:workflow_error`,
        summary:
          "Workflow error in LendLoop: Daily Overdue Loan Reminders (Fetch Overdue Loans from Convex)",
        errorMessage: "The connection timed out after 15000 ms",
      },
      at(0.3),
    );
  }
}

// Writes directly to the database, so seeding never triggers n8n notifications.
export const seedDemoData = internalMutation({
  args: { forEmail: v.string(), gmailLocalPart: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    const me = await ctx.db
      .query("users")
      .withIndex("by_email", (q) =>
        q.eq("email", args.forEmail.trim().toLowerCase()),
      )
      .first();
    if (!me) {
      throw new ConvexError("Sign in to LendLoop once before seeding.");
    }

    const people = await upsertNeighbors(ctx, now, args.gmailLocalPart);
    await clearDemoData(ctx, new Set(Object.values(people)), me._id);
    people.me = me._id;

    for (const [key, { isTrustedLender }] of Object.entries(SEED_NEIGHBORS)) {
      if (!isTrustedLender) continue;
      await ctx.db.insert("auditEvents", {
        action: "grant_trusted",
        actorId: me._id,
        memberId: people[key as SeedPerson],
        createdAt: now - 60 * DAY_MS,
      });
    }

    const tools = new Map<string, Doc<"tools">>();
    for (const [
      index,
      { owner, isRemoved, ...fields },
    ] of SEED_TOOLS.entries()) {
      const createdAt = now - (90 - index) * DAY_MS;
      const toolId = await ctx.db.insert("tools", {
        ...fields,
        ownerId: people[owner],
        isRemoved: isRemoved ?? false,
        removedAt: isRemoved ? now - 27 * DAY_MS : undefined,
        removedBy: isRemoved ? people[owner] : undefined,
        isLentOut: false,
        createdAt,
        updatedAt: createdAt,
      });
      if (isRemoved) {
        await ctx.db.insert("auditEvents", {
          action: "remove_tool",
          actorId: people[owner],
          toolId,
          createdAt: now - 27 * DAY_MS,
        });
      }
      const tool = await ctx.db.get(toolId);
      if (tool) tools.set(tool.name, tool);
    }

    const oldestFirst = [...SEED_LOANS].sort(
      (a, b) => b.requestedDaysAgo - a.requestedDaysAgo,
    );
    for (const loan of oldestFirst) {
      const tool = tools.get(loan.tool);
      if (!tool) throw new ConvexError(`Unknown seed tool: ${loan.tool}`);
      await insertLoan(ctx, now, loan, tool, people[loan.borrower]);
    }

    for (const tool of await ctx.db.query("tools").collect()) {
      await refreshToolAvailability(ctx, tool._id);
    }

    return {
      neighbors: Object.keys(SEED_NEIGHBORS).length,
      tools: SEED_TOOLS.length,
      loans: SEED_LOANS.length,
    };
  },
});
