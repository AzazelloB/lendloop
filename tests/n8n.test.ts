import { describe, expect, test, vi } from "vitest";
import { internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  buildSigningPayload,
  signPayloadJwt,
  verifyBearerPayloadJwt,
} from "../convex/lib/hmac";
import { fixClock, setup, TODAY } from "./helpers";

fixClock();

const SECRET = "n8n-to-convex";
const sign = (
  payload: string,
  overrides: Partial<Parameters<typeof signPayloadJwt>[0]> = {},
) =>
  signPayloadJwt({
    secret: SECRET,
    payload,
    issuer: "lendloop-n8n",
    audience: "lendloop-convex",
    ...overrides,
  });

async function setupApi() {
  vi.stubEnv("CONVEX_N8N_API_SECRET", SECRET);
  const app = await setup();

  const post = async (path: string, body: object, token?: string) => {
    const rawBody = JSON.stringify(body);
    return await app.t.fetch(path, {
      method: "POST",
      body: rawBody,
      headers: {
        Authorization: `Bearer ${token ?? (await sign(buildSigningPayload("POST", path, rawBody)))}`,
      },
    });
  };
  const getOverdue = async () => {
    const path = "/n8n/overdue-loans";
    const token = await sign(buildSigningPayload("GET", path));
    const response = await app.t.fetch(path, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return (await response.json()).overdueLoans as Array<{ loanId: string }>;
  };
  const report = (loanId: Id<"loans">, status: "sent" | "failed") =>
    post("/n8n/reminder-status", {
      loanId,
      status,
      reminderDate: TODAY,
      idempotencyKey: `overdue:${loanId}:${TODAY}`,
    });

  return { ...app, post, getOverdue, report };
}

describe("signatures", () => {
  test("unsigned, altered, expired, and wrongly signed calls are rejected", async () => {
    const { t, ben, addLoan, post, getLoan } = await setupApi();
    const loanId = await addLoan(ben, "2026-06-01", "2026-06-10");
    const body = {
      loanId,
      status: "sent",
      reminderDate: TODAY,
      idempotencyKey: "k",
    };
    const path = "/n8n/reminder-status";
    const raw = buildSigningPayload("POST", path, JSON.stringify(body));
    const tokens = {
      unsigned: "",
      altered: await sign(raw.replace("sent", "failed")),
      expired: await sign(raw, { nowMs: Date.now() - 10 * 60 * 1000 }),
      wrongSecret: await sign(raw, { secret: "convex-to-n8n" }),
      wrongIssuer: await sign(raw, { issuer: "someone-else" }),
      wrongAudience: await sign(raw, { audience: "another-app" }),
      otherEndpoint: await sign(raw.replace(path, "/n8n/error-report")),
    };
    for (const [name, token] of Object.entries(tokens)) {
      const response = await post("/n8n/reminder-status", body, token);
      expect(response.status, name).toBe(401);
    }
    expect((await t.fetch("/n8n/overdue-loans")).status).toBe(401);
    expect((await post("/n8n/error-report", {}, "")).status).toBe(401);
    expect((await getLoan(loanId))?.reminderCount).toBe(0);
  });
});

describe("overdue reminders", () => {
  test("a repeated report counts once, and a failed one can later become sent", async () => {
    const { ben, addLoan, report, getOverdue, getLoan, t } = await setupApi();
    const loanId = await addLoan(ben, "2026-06-01", "2026-06-10");
    expect(await getOverdue()).toHaveLength(1);

    await report(loanId, "failed");
    expect((await getLoan(loanId))?.reminderCount).toBe(0);
    expect(await getOverdue()).toHaveLength(1);

    await report(loanId, "sent");
    await report(loanId, "sent");
    await report(loanId, "failed");
    expect((await getLoan(loanId))?.reminderCount).toBe(1);
    expect(await getOverdue()).toEqual([]);

    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events.map((event) => event.status)).toEqual(["sent"]);
  });

  test("only the person who has the tool is reminded", async () => {
    const { ben, cara, addLoan, getOverdue } = await setupApi();
    const late = await addLoan(ben, "2026-06-01", "2026-06-08");
    await addLoan(cara, "2026-06-10", "2026-06-12");
    const overdue = await getOverdue();
    expect(overdue.map((loan) => loan.loanId)).toEqual([late]);
  });
});

describe("notifications", () => {
  test("send a signed, minimal message and log the result", async () => {
    vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "https://n8n.test/webhook");
    vi.stubEnv("N8N_WEBHOOK_SECRET", "convex-to-n8n");
    const { t, ben, request } = await setup();
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ ok: true, executionId: "42" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const loanId = await request(ben, "2026-06-20", "2026-06-22");
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0];
    const payload = String(init.body);
    expect(JSON.parse(payload)).toEqual({
      eventId: `loan_event:${loanId}:request_created`,
      eventType: "request_created",
      loanId,
      toolName: "Drill",
      startDate: "2026-06-20",
      endDate: "2026-06-22",
      recipientName: "olive",
      recipientEmail: "olive@example.com",
      actorName: "ben",
    });
    const authorizationHeader = new Headers(init.headers).get("authorization");
    expect(
      await verifyBearerPayloadJwt({
        secret: "convex-to-n8n",
        authorizationHeader,
        payload,
        issuer: "lendloop-convex",
        audience: "lendloop-n8n",
      }),
    ).toEqual({ valid: true });

    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events).toMatchObject([
      { status: "sent", workflowExecutionId: "42", loanId },
    ]);
  });

  test("an undelivered message is logged as failed, not lost", async () => {
    const { t, ben, addLoan } = await setup();
    vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "https://n8n.test/webhook");
    vi.stubEnv("N8N_WEBHOOK_SECRET", "convex-to-n8n");
    vi.stubGlobal("fetch", async () => new Response("no", { status: 401 }));

    const loanId = await addLoan(ben, "2026-06-20", "2026-06-22");
    await t.action(internal.notifications.dispatchLoanEvent, {
      loanId,
      eventType: "request_approved",
      idempotencyKey: "k",
    });
    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events).toMatchObject([{ status: "failed", loanId }]);
    expect(events[0].errorMessage).toContain("401");
  });
});
