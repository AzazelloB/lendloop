import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type QueryCtx, query } from "./_generated/server";
import { logAudit } from "./lib/audit";
import {
  extractDisplayName,
  getCurrentUserOrNull,
  getRole,
  requireAdmin,
} from "./lib/auth";

// Profile data comes only from the signed Clerk token: notifications go to this email, so clients must never supply it.
export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Authentication required");

    const email = identity.email?.trim().toLowerCase();
    if (!email || !identity.emailVerified) {
      throw new ConvexError(
        "A verified email is required. Check the Clerk session token claims in the README.",
      );
    }

    const now = Date.now();
    const name = extractDisplayName(identity);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) {
      if (existing.deletedAt) {
        throw new ConvexError("This account has been deleted.");
      }
      const isCurrent = existing.name === name && existing.email === email;
      // Writing an unchanged profile would re-run every query that reads it.
      if (!isCurrent) {
        await ctx.db.patch(existing._id, { name, email, updatedAt: now });
      }
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      name,
      email,
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const getMe = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrNull(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});

// Counts stop at 100 rows: the UI renders anything above 99 as "99+".
const COUNT_LIMIT = 100;

async function countListings(ctx: QueryCtx, ownerId: Id<"users">) {
  const tools = await ctx.db
    .query("tools")
    .withIndex("by_owner_and_removed", (q) =>
      q.eq("ownerId", ownerId).eq("isRemoved", false),
    )
    .take(COUNT_LIMIT);
  return tools.length;
}

async function countLends(
  ctx: QueryCtx,
  ownerId: Id<"users">,
  status: Doc<"loans">["status"],
) {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_owner_and_status", (q) =>
      q.eq("ownerId", ownerId).eq("status", status),
    )
    .take(COUNT_LIMIT);
  return loans.length;
}

export const getNavCounts = query({
  args: {},
  handler: async (ctx) => {
    const currentUser = await getCurrentUserOrNull(ctx);
    if (!currentUser) return null;
    const userId = currentUser._id;
    const [listings, pendingIncoming, requests] = await Promise.all([
      countListings(ctx, userId),
      countLends(ctx, userId, "pending"),
      ctx.db
        .query("loans")
        .withIndex("by_borrower_and_created", (q) => q.eq("borrowerId", userId))
        .take(COUNT_LIMIT),
    ]);
    return { listings, pendingIncoming, requests: requests.length };
  },
});

export const listUsersForAdmin = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("users")
      .withIndex("by_deleted", (q) => q.eq("deletedAt", undefined))
      .order("desc")
      .paginate(args.paginationOpts);

    const page = await Promise.all(
      result.page.map(async (user) => {
        const [listingCount, completedLends] = await Promise.all([
          countListings(ctx, user._id),
          countLends(ctx, user._id, "returned"),
        ]);
        return {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: getRole(user.clerkId, user.email),
          isTrustedLender: user.isTrustedLender,
          listingCount,
          completedLends,
        };
      }),
    );
    return { ...result, page };
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target || target.deletedAt) throw new ConvexError("User not found");

    await ctx.db.patch(args.userId, {
      isTrustedLender: args.isTrustedLender,
      updatedAt: Date.now(),
    });
    await logAudit(ctx, {
      actorId: admin._id,
      action: args.isTrustedLender ? "grant_trusted" : "revoke_trusted",
      memberId: target._id,
    });
    return {
      ok: true,
      userId: args.userId,
      isTrustedLender: args.isTrustedLender,
    };
  },
});
