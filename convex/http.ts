import { verifyWebhook } from "@clerk/backend/webhooks";
import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import { isValidIsoDate, todayUtcIsoDate } from "./lib/constants";
import { buildSigningPayload, verifyBearerPayloadJwt } from "./lib/hmac";

const http = httpRouter();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

// Returns the 401 response, or null when the call really comes from our n8n.
async function rejectUnsigned(
  request: Request,
  rawBody = "",
): Promise<Response | null> {
  const { pathname, search } = new URL(request.url);
  const { valid, reason } = await verifyBearerPayloadJwt({
    secret: process.env.CONVEX_N8N_API_SECRET,
    authorizationHeader: request.headers.get("authorization"),
    issuer: "lendloop-n8n",
    audience: "lendloop-convex",
    payload: buildSigningPayload(
      request.method,
      `${pathname}${search}`,
      rawBody,
    ),
  });
  return valid
    ? null
    : jsonResponse({ ok: false, error: "Unauthorized", reason }, 401);
}

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () =>
    jsonResponse({ ok: true, service: "lendloop-convex" }),
  ),
});

http.route({
  path: "/n8n/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const rejected = await rejectUnsigned(request);
    if (rejected) return rejected;

    const requestedDate = new URL(request.url).searchParams.get("asOf");
    const asOfDate =
      requestedDate && isValidIsoDate(requestedDate)
        ? requestedDate
        : todayUtcIsoDate();

    const overdueLoans = await ctx.runQuery(
      internal.automation.getOverdueLoansInternal,
      { asOfDate },
    );

    return jsonResponse({
      ok: true,
      asOfDate,
      count: overdueLoans.length,
      overdueLoans,
    });
  }),
});

http.route({
  path: "/n8n/reminder-status",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const rejected = await rejectUnsigned(request, rawBody);
    if (rejected) return rejected;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
    }

    if (
      typeof parsed.loanId !== "string" ||
      typeof parsed.idempotencyKey !== "string" ||
      typeof parsed.reminderDate !== "string" ||
      !isValidIsoDate(parsed.reminderDate) ||
      (parsed.status !== "sent" && parsed.status !== "failed")
    ) {
      return jsonResponse(
        { ok: false, error: "Missing or invalid fields" },
        400,
      );
    }

    const result = await ctx.runMutation(
      internal.automation.recordReminderStatusInternal,
      {
        loanId: parsed.loanId as Id<"loans">,
        idempotencyKey: parsed.idempotencyKey,
        reminderDate: parsed.reminderDate,
        status: parsed.status,
        channel: typeof parsed.channel === "string" ? parsed.channel : "email",
        workflowExecutionId:
          typeof parsed.workflowExecutionId === "string"
            ? parsed.workflowExecutionId
            : undefined,
        errorMessage:
          typeof parsed.errorMessage === "string"
            ? parsed.errorMessage.slice(0, 500)
            : undefined,
      },
    );

    return jsonResponse(result, result.ok ? 200 : 404);
  }),
});

http.route({
  path: "/n8n/error-report",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const rejected = await rejectUnsigned(request, rawBody);
    if (rejected) return rejected;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
    }

    const executionId =
      typeof parsed.executionId === "string"
        ? parsed.executionId
        : `unknown-${Date.now()}`;
    const workflowName =
      typeof parsed.workflowName === "string"
        ? parsed.workflowName
        : "n8n workflow";
    const failedNode =
      typeof parsed.failedNode === "string" ? parsed.failedNode : "";

    await ctx.runMutation(internal.automation.recordAutomationEventInternal, {
      loanId:
        typeof parsed.loanId === "string"
          ? (parsed.loanId as Id<"loans">)
          : undefined,
      idempotencyKey:
        typeof parsed.idempotencyKey === "string"
          ? parsed.idempotencyKey
          : `workflow_error:${executionId}`,
      eventType: "workflow_error",
      status: "failed",
      summary: `Workflow error in ${workflowName}${failedNode ? ` (${failedNode})` : ""}`,
      channel: "n8n-error-workflow",
      workflowExecutionId: executionId,
      errorMessage:
        typeof parsed.errorMessage === "string"
          ? parsed.errorMessage.slice(0, 500)
          : "Unhandled workflow error",
    });

    return jsonResponse({ ok: true, recorded: true });
  }),
});

http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const event = await verifyWebhook(request, {
      signingSecret: process.env.CLERK_WEBHOOK_SIGNING_SECRET,
    }).catch(() => null);
    if (!event) return jsonResponse({ ok: false, error: "Unauthorized" }, 401);

    if (event.type === "user.deleted" && event.data.id) {
      await ctx.runMutation(internal.accounts.erase, {
        clerkId: event.data.id,
      });
    }
    return jsonResponse({ ok: true });
  }),
});

export default http;
