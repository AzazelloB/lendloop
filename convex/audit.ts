import { paginationOptsValidator } from "convex/server";
import type { Doc } from "./_generated/dataModel";
import { type QueryCtx, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";

async function describeEvent(ctx: QueryCtx, event: Doc<"auditEvents">) {
  const [actor, loan, tool, member] = await Promise.all([
    ctx.db.get(event.actorId),
    event.loanId ? ctx.db.get(event.loanId) : null,
    event.toolId ? ctx.db.get(event.toolId) : null,
    event.memberId ? ctx.db.get(event.memberId) : null,
  ]);
  const ownerId = loan?.ownerId ?? tool?.ownerId;
  const actorRole =
    event.action === "delete_account"
      ? ("member" as const)
      : event.actorId === ownerId
        ? ("lender" as const)
        : event.actorId === loan?.borrowerId
          ? ("borrower" as const)
          : ("admin" as const);

  return {
    _id: event._id,
    action: event.action,
    actorName: actor?.name ?? "Former member",
    actorRole,
    subject: loan?.toolNameSnapshot ?? tool?.name ?? member?.name ?? null,
    createdAt: event.createdAt,
  };
}

export const listForAdmin = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("auditEvents")
      .withIndex("by_created")
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map((event) => describeEvent(ctx, event)),
      ),
    };
  },
});
