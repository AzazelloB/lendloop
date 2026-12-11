import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const toolCategoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("hand_tools"),
  v.literal("other"),
);

export const toolConditionValidator = v.union(
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair"),
);

export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
  v.literal("cancelled"),
);

export const automationEventTypeValidator = v.union(
  v.literal("request_created"),
  v.literal("request_approved"),
  v.literal("request_declined"),
  v.literal("loan_returned"),
  v.literal("request_cancelled"),
  v.literal("overdue_reminder"),
  v.literal("workflow_error"),
);

export const automationStatusValidator = v.union(
  v.literal("sent"),
  v.literal("failed"),
  v.literal("skipped"),
);

export const auditActionValidator = v.union(
  v.literal("approve"),
  v.literal("decline"),
  v.literal("cancel"),
  v.literal("return"),
  v.literal("remove_tool"),
  v.literal("grant_trusted"),
  v.literal("revoke_trusted"),
  v.literal("delete_account"),
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    email: v.string(),
    isTrustedLender: v.boolean(),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"])
    .index("by_deleted", ["deletedAt"]),

  tools: defineTable({
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
    ownerId: v.id("users"),
    isRemoved: v.boolean(),
    isLentOut: v.boolean(),
    removedAt: v.optional(v.number()),
    removedBy: v.optional(v.id("users")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner_and_removed", ["ownerId", "isRemoved"])
    .index("by_owner_and_removed_and_lent", [
      "ownerId",
      "isRemoved",
      "isLentOut",
    ])
    .index("by_owner_and_removed_and_category", [
      "ownerId",
      "isRemoved",
      "category",
    ])
    .index("by_owner_and_removed_and_category_and_lent", [
      "ownerId",
      "isRemoved",
      "category",
      "isLentOut",
    ])
    .index("by_removed", ["isRemoved"])
    .index("by_removed_and_lent", ["isRemoved", "isLentOut"])
    .index("by_removed_and_category", ["isRemoved", "category"])
    .index("by_removed_and_category_and_lent", [
      "isRemoved",
      "category",
      "isLentOut",
    ]),

  loans: defineTable({
    toolId: v.id("tools"),
    toolNameSnapshot: v.string(),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    approvedAt: v.optional(v.number()),
    declinedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
    lastReminderSentAt: v.optional(v.number()),
    lastReminderDate: v.optional(v.string()),
    reminderCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tool_and_status", ["toolId", "status"])
    .index("by_owner", ["ownerId"])
    .index("by_owner_and_status", ["ownerId", "status"])
    .index("by_borrower_and_created", ["borrowerId", "createdAt"])
    .index("by_status", ["status"])
    .index("by_status_and_end_date", ["status", "endDate"]),

  automationEvents: defineTable({
    loanId: v.optional(v.id("loans")),
    idempotencyKey: v.string(),
    eventType: automationEventTypeValidator,
    status: automationStatusValidator,
    summary: v.string(),
    channel: v.optional(v.string()),
    workflowExecutionId: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_loan", ["loanId"])
    .index("by_idempotency_key", ["idempotencyKey"]),

  auditEvents: defineTable({
    actorId: v.id("users"),
    action: auditActionValidator,
    loanId: v.optional(v.id("loans")),
    toolId: v.optional(v.id("tools")),
    memberId: v.optional(v.id("users")),
    createdAt: v.number(),
  }).index("by_created", ["createdAt"]),
});
