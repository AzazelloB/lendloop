import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { getCurrentUserOrNull, requireCurrentUser } from "./lib/auth";
import { listToolLoans, refreshToolAvailability } from "./lib/availability";
import { EMPTY_PAGE, type ToolCategory } from "./lib/constants";
import { listOpenLoans, removeListing } from "./lib/listings";
import { toolCategoryValidator, toolConditionValidator } from "./schema";

function validateToolInput(args: { name: string; description: string }) {
  const name = args.name.trim();
  const description = args.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new ConvexError("Tool name must be between 2 and 80 characters.");
  }
  if (description.length < 5 || description.length > 500) {
    throw new ConvexError("Description must be between 5 and 500 characters.");
  }
  return { name, description };
}

// Public projection intentionally strips all owner metadata and internal fields at query time.
export const listPublic = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("tools")
      .withIndex("by_removed_and_lent", (q) =>
        q.eq("isRemoved", false).eq("isLentOut", false),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    return {
      ...result,
      page: result.page.map((t) => ({
        _id: t._id,
        name: t.name,
        category: t.category,
      })),
    };
  },
});

interface CatalogFilters {
  category?: ToolCategory;
  availableOnly?: boolean;
}

function allToolsQuery(
  ctx: QueryCtx,
  { category, availableOnly }: CatalogFilters,
) {
  const tools = ctx.db.query("tools");
  if (category && availableOnly) {
    return tools.withIndex("by_removed_and_category_and_lent", (q) =>
      q.eq("isRemoved", false).eq("category", category).eq("isLentOut", false),
    );
  }
  if (category) {
    return tools.withIndex("by_removed_and_category", (q) =>
      q.eq("isRemoved", false).eq("category", category),
    );
  }
  if (availableOnly) {
    return tools.withIndex("by_removed_and_lent", (q) =>
      q.eq("isRemoved", false).eq("isLentOut", false),
    );
  }
  return tools.withIndex("by_removed", (q) => q.eq("isRemoved", false));
}

function myToolsQuery(
  ctx: QueryCtx,
  ownerId: Id<"users">,
  { category, availableOnly }: CatalogFilters,
) {
  const tools = ctx.db.query("tools");
  if (category && availableOnly) {
    return tools.withIndex("by_owner_and_removed_and_category_and_lent", (q) =>
      q
        .eq("ownerId", ownerId)
        .eq("isRemoved", false)
        .eq("category", category)
        .eq("isLentOut", false),
    );
  }
  if (category) {
    return tools.withIndex("by_owner_and_removed_and_category", (q) =>
      q.eq("ownerId", ownerId).eq("isRemoved", false).eq("category", category),
    );
  }
  if (availableOnly) {
    return tools.withIndex("by_owner_and_removed_and_lent", (q) =>
      q.eq("ownerId", ownerId).eq("isRemoved", false).eq("isLentOut", false),
    );
  }
  return tools.withIndex("by_owner_and_removed", (q) =>
    q.eq("ownerId", ownerId).eq("isRemoved", false),
  );
}

export const listCatalog = query({
  args: {
    paginationOpts: paginationOptsValidator,
    mine: v.optional(v.boolean()),
    category: v.optional(toolCategoryValidator),
    availableOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, { paginationOpts, mine, ...filters }) => {
    const currentUser = await getCurrentUserOrNull(ctx);
    if (!currentUser) return EMPTY_PAGE;

    const tools = mine
      ? myToolsQuery(ctx, currentUser._id, filters)
      : allToolsQuery(ctx, filters);
    const result = await tools.order("desc").paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (tool) => {
        const isOwner = tool.ownerId === currentUser._id;
        const [owner, approved, pending] = await Promise.all([
          ctx.db.get(tool.ownerId),
          listToolLoans(ctx, tool._id, "approved"),
          isOwner ? listToolLoans(ctx, tool._id, "pending") : [],
        ]);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          isLentOut: tool.isLentOut,
          bookedRanges: approved
            .map(({ startDate, endDate }) => ({ startDate, endDate }))
            .sort((a, b) => a.startDate.localeCompare(b.startDate)),
          ownerName: owner?.name ?? "Neighbor",
          ownerIsTrustedLender: owner?.isTrustedLender ?? false,
          isOwner,
          pendingRequestCount: pending.length,
        };
      }),
    );
    return { ...result, page };
  },
});

export const refreshAvailability = internalMutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => refreshToolAvailability(ctx, args.toolId),
});

export const create = mutation({
  args: {
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireCurrentUser(ctx);
    const { name, description } = validateToolInput(args);
    const now = Date.now();

    return await ctx.db.insert("tools", {
      name,
      category: args.category,
      condition: args.condition,
      description,
      ownerId: currentUser._id,
      isRemoved: false,
      isLentOut: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const currentUser = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.isRemoved)
      throw new ConvexError("Tool listing not found.");
    if (tool.ownerId !== currentUser._id) {
      throw new ConvexError("Forbidden: you can only edit your own listings.");
    }

    const { name, description } = validateToolInput(args);
    await ctx.db.patch(args.toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const currentUser = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.isRemoved)
      throw new ConvexError("Tool listing not found.");

    const isOwner = tool.ownerId === currentUser._id;
    const isAdmin = currentUser.role === "admin";
    if (!isOwner && !isAdmin) {
      throw new ConvexError(
        "Forbidden: you can only remove your own listings.",
      );
    }

    if (!isAdmin) {
      const openLoans = await listOpenLoans(ctx, tool._id);
      if (openLoans.some(({ handedOver }) => handedOver)) {
        throw new ConvexError(
          "This tool is out on loan. Mark the loan returned first.",
        );
      }
    }
    await removeListing(ctx, tool, currentUser._id);
    return { ok: true };
  },
});
