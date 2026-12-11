import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { logAudit } from "./lib/audit";
import { removeListing } from "./lib/listings";
import { applyLoanAction, loadLoanPhase } from "./lib/loanActions";
import { isHandedOver } from "./lib/loanMachine";

// Called when an account is deleted in Clerk. The emptied row stays so the other side of each loan keeps its history.
export const erase = internalMutation({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
    if (!user || user.deletedAt) return;

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner_and_removed", (q) => q.eq("ownerId", user._id))
      .collect();
    for (const tool of tools) {
      if (!tool.isRemoved) await removeListing(ctx, tool, user._id);
      await ctx.db.patch(tool._id, { description: "" });
    }

    const borrowed = await ctx.db
      .query("loans")
      .withIndex("by_borrower_and_created", (q) => q.eq("borrowerId", user._id))
      .collect();
    for (const loan of borrowed) {
      if (loan.status !== "pending" && loan.status !== "approved") continue;
      if (isHandedOver(await loadLoanPhase(ctx, loan))) continue;
      await applyLoanAction(ctx, loan, "cancel", ["borrower"], user._id);
    }

    const now = Date.now();
    await ctx.db.patch(user._id, {
      name: "Former member",
      email: "",
      isTrustedLender: false,
      deletedAt: now,
      updatedAt: now,
    });
    await logAudit(ctx, { actorId: user._id, action: "delete_account" });
  },
});
