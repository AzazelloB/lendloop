import { type PaginationResult, paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import {
  getCurrentUserOrNull,
  requireAdmin,
  requireCurrentUser,
} from "./lib/auth";
import { listToolLoans } from "./lib/availability";
import {
  dateRangesOverlap,
  daysBetweenIsoDates,
  EMPTY_PAGE,
  isDateOver,
  isValidIsoDate,
  MAX_REQUESTS_PER_DAY,
  todayUtcIsoDate,
} from "./lib/constants";
import {
  applyLoanAction,
  loadLoanPhase,
  notifyLoanEvent,
} from "./lib/loanActions";
import {
  getAvailableActions,
  LOAN_ACTIONS,
  type LoanActor,
} from "./lib/loanMachine";
import { loanStatusValidator } from "./schema";

async function hydrateLoan(
  ctx: QueryCtx,
  loan: Doc<"loans">,
  viewer: LoanActor,
) {
  const [phase, owner, borrower, events] = await Promise.all([
    loadLoanPhase(ctx, loan),
    ctx.db.get(loan.ownerId),
    ctx.db.get(loan.borrowerId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(5),
  ]);

  return {
    _id: loan._id,
    toolName: loan.toolNameSnapshot,
    startDate: loan.startDate,
    endDate: loan.endDate,
    phase,
    actions: getAvailableActions(phase, [viewer]),
    daysOverdue:
      phase === "overdue"
        ? daysBetweenIsoDates(loan.endDate, todayUtcIsoDate())
        : 0,
    ownerName: owner?.name ?? "Neighbor",
    ownerIsTrustedLender: owner?.isTrustedLender ?? false,
    borrowerName: borrower?.name ?? "Neighbor",
    recentAutomation: events.map((event) => ({
      _id: event._id,
      status: event.status,
      summary: event.summary,
      // Mail errors can quote the recipient address, so only admins see them.
      errorMessage: viewer === "admin" ? event.errorMessage : undefined,
      updatedAt: event.updatedAt,
    })),
  };
}

async function hydrateLoanPage(
  ctx: QueryCtx,
  result: PaginationResult<Doc<"loans">>,
  viewer: LoanActor,
) {
  return {
    ...result,
    page: await Promise.all(
      result.page.map((loan) => hydrateLoan(ctx, loan, viewer)),
    ),
  };
}

export const createRequest = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const borrower = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);

    if (!tool || tool.isRemoved) {
      throw new ConvexError("Tool listing not found or no longer available.");
    }
    if (tool.ownerId === borrower._id) {
      throw new ConvexError("You cannot request to borrow your own tool.");
    }
    if (!isValidIsoDate(args.startDate) || !isValidIsoDate(args.endDate)) {
      throw new ConvexError("Please provide valid YYYY-MM-DD dates.");
    }

    if (isDateOver(args.startDate)) {
      throw new ConvexError("Start date cannot be in the past.");
    }
    if (args.endDate < args.startDate) {
      throw new ConvexError("Return date must be on or after the start date.");
    }
    if (daysBetweenIsoDates(args.startDate, args.endDate) > 60) {
      throw new ConvexError("Borrow requests cannot exceed 60 days.");
    }

    const now = Date.now();
    const recentRequests = await ctx.db
      .query("loans")
      .withIndex("by_borrower_and_created", (q) =>
        q
          .eq("borrowerId", borrower._id)
          .gt("createdAt", now - 24 * 60 * 60 * 1000),
      )
      .take(MAX_REQUESTS_PER_DAY);
    if (recentRequests.length === MAX_REQUESTS_PER_DAY) {
      throw new ConvexError(
        `You can send up to ${MAX_REQUESTS_PER_DAY} requests a day. Please try again later.`,
      );
    }

    const [approvedLoans, pendingLoans] = await Promise.all([
      listToolLoans(ctx, args.toolId, "approved"),
      listToolLoans(ctx, args.toolId, "pending"),
    ]);

    const conflict = approvedLoans.find((loan) =>
      dateRangesOverlap(
        args.startDate,
        args.endDate,
        loan.startDate,
        loan.endDate,
      ),
    );
    if (conflict) {
      throw new ConvexError(
        `This tool is already reserved from ${conflict.startDate} to ${conflict.endDate}.`,
      );
    }

    const duplicatePending = pendingLoans.find(
      (loan) =>
        loan.borrowerId === borrower._id &&
        dateRangesOverlap(
          args.startDate,
          args.endDate,
          loan.startDate,
          loan.endDate,
        ),
    );
    if (duplicatePending) {
      throw new ConvexError(
        "You already have a pending request for this tool overlapping those dates.",
      );
    }

    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      toolNameSnapshot: tool.name,
      ownerId: tool.ownerId,
      borrowerId: borrower._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      reminderCount: 0,
      createdAt: now,
      updatedAt: now,
    });

    await notifyLoanEvent(ctx, loanId, "request_created");

    return loanId;
  },
});

export const act = mutation({
  args: {
    loanId: v.id("loans"),
    action: v.union(...LOAN_ACTIONS.map((action) => v.literal(action))),
  },
  handler: async (ctx, { loanId, action }) => {
    const currentUser = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Loan not found.");

    const actors: LoanActor[] = [];
    if (loan.ownerId === currentUser._id) actors.push("owner");
    if (loan.borrowerId === currentUser._id) actors.push("borrower");
    if (currentUser.role === "admin") actors.push("admin");

    await applyLoanAction(ctx, loan, action, actors, currentUser._id);
    return { ok: true };
  },
});

export const listMyRequests = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUserOrNull(ctx);
    if (!currentUser) return EMPTY_PAGE;
    const result = await ctx.db
      .query("loans")
      .withIndex("by_borrower_and_created", (q) =>
        q.eq("borrowerId", currentUser._id),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return await hydrateLoanPage(ctx, result, "borrower");
  },
});

export const listIncomingRequests = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUserOrNull(ctx);
    if (!currentUser) return EMPTY_PAGE;
    const result = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", currentUser._id))
      .order("desc")
      .paginate(args.paginationOpts);
    return await hydrateLoanPage(ctx, result, "owner");
  },
});

export const listAllForAdmin = query({
  args: {
    paginationOpts: paginationOptsValidator,
    status: v.optional(v.union(loanStatusValidator, v.literal("overdue"))),
  },
  handler: async (ctx, { paginationOpts, status }) => {
    await requireAdmin(ctx);
    const loans = ctx.db.query("loans");
    const filtered =
      status === undefined
        ? loans
        : status === "overdue"
          ? loans.withIndex("by_status_and_end_date", (q) =>
              q.eq("status", "approved").lt("endDate", todayUtcIsoDate()),
            )
          : loans.withIndex("by_status", (q) => q.eq("status", status));
    const result = await filtered
      .order(status === "overdue" ? "asc" : "desc")
      .paginate(paginationOpts);
    return await hydrateLoanPage(ctx, result, "admin");
  },
});
