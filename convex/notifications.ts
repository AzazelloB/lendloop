import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { isDemoEmail } from "./lib/constants";
import { signPayloadJwt } from "./lib/hmac";

const EVENT_SUMMARIES = {
  request_created: "Request notification sent to lender",
  request_approved: "Approval notification sent to borrower",
  request_declined: "Decline notification sent to borrower",
  loan_returned: "Return confirmation sent to borrower",
  request_cancelled: "Cancellation notification sent to lender",
} as const;

const MAX_ATTEMPTS = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned"),
      v.literal("request_cancelled"),
    ),
    idempotencyKey: v.string(),
  },
  handler: async (ctx, args) => {
    const payload = await ctx.runQuery(
      internal.automation.getLoanNotificationPayloadInternal,
      { loanId: args.loanId, eventType: args.eventType },
    );
    if (!payload) return;

    if (isDemoEmail(payload.recipientEmail)) {
      await ctx.runMutation(internal.automation.recordAutomationEventInternal, {
        loanId: args.loanId,
        idempotencyKey: args.idempotencyKey,
        eventType: args.eventType,
        status: "skipped",
        summary: "Notification skipped (demo member)",
      });
      return;
    }

    const webhookUrl = process.env.N8N_REQUEST_WEBHOOK_URL;
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      await ctx.runMutation(internal.automation.recordAutomationEventInternal, {
        loanId: args.loanId,
        idempotencyKey: args.idempotencyKey,
        eventType: args.eventType,
        status: "skipped",
        summary: "Notification skipped (n8n webhook env vars not configured)",
        channel: "n8n-webhook",
      });
      return;
    }

    const rawBody = JSON.stringify({
      eventId: args.idempotencyKey,
      eventType: payload.eventType,
      loanId: payload.loanId,
      toolName: payload.toolName,
      startDate: payload.startDate,
      endDate: payload.endDate,
      recipientName: payload.recipientName,
      recipientEmail: payload.recipientEmail,
      actorName: payload.actorName,
    });

    let lastError = "Unknown webhook delivery error";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const bearerJwt = await signPayloadJwt({
          secret: webhookSecret,
          payload: rawBody,
          issuer: "lendloop-convex",
          audience: "lendloop-n8n",
        });

        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${bearerJwt}`,
            "X-LendLoop-Event-Id": args.idempotencyKey,
          },
          body: rawBody,
        });

        if (response.ok) {
          let executionId: string | undefined;
          try {
            const json = (await response.json()) as { executionId?: unknown };
            if (typeof json.executionId === "string")
              executionId = json.executionId;
          } catch {}

          await ctx.runMutation(
            internal.automation.recordAutomationEventInternal,
            {
              loanId: args.loanId,
              idempotencyKey: args.idempotencyKey,
              eventType: args.eventType,
              status: "sent",
              summary: EVENT_SUMMARIES[args.eventType],
              channel: "email",
              workflowExecutionId: executionId,
            },
          );
          return;
        }

        const errorBody = await response.text().catch(() => "");
        lastError = `n8n webhook returned HTTP ${response.status}${
          errorBody ? `: ${errorBody.slice(0, 200)}` : ""
        }`;
        if (
          response.status >= 400 &&
          response.status < 500 &&
          response.status !== 429
        ) {
          break;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }

      if (attempt < MAX_ATTEMPTS) {
        await sleep(500 * 2 ** (attempt - 1));
      }
    }

    await ctx.runMutation(internal.automation.recordAutomationEventInternal, {
      loanId: args.loanId,
      idempotencyKey: args.idempotencyKey,
      eventType: args.eventType,
      status: "failed",
      summary: "Notification delivery failed after retries",
      channel: "email",
      errorMessage: lastError,
    });
  },
});
