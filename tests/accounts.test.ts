import { Webhook } from "standardwebhooks";
import { expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { firstPage, fixClock, setup } from "./helpers";

fixClock();

const SECRET = `whsec_${btoa("clerk-webhook-secret-for-tests")}`;

async function setupWebhook() {
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", SECRET);
  const app = await setup();
  const deleteAccount = (clerkId: string, secret = SECRET) => {
    const body = JSON.stringify({
      type: "user.deleted",
      data: { id: clerkId, object: "user", deleted: true },
    });
    const now = new Date();
    return app.t.fetch("/clerk-webhook", {
      method: "POST",
      body,
      headers: {
        "svix-id": "msg_1",
        "svix-timestamp": String(Math.floor(now.getTime() / 1000)),
        "svix-signature": new Webhook(secret).sign("msg_1", now, body),
      },
    });
  };
  return { ...app, deleteAccount };
}

test("a deletion call that Clerk did not sign is rejected", async () => {
  const { t, olive, deleteAccount } = await setupWebhook();
  const forged = `whsec_${btoa("a-different-secret-entirely")}`;
  expect((await deleteAccount("olive", forged)).status).toBe(401);
  expect((await t.run((ctx) => ctx.db.get(olive.id)))?.name).toBe("olive");
});

test("deleting an account erases the member and closes their open bookings", async () => {
  const app = await setupWebhook();
  const { t, olive, ben, ada, request, act, getLoan, getTool } = app;
  const booked = await request(ben, "2026-06-20", "2026-06-22");
  await act(olive, booked, "approve");

  expect((await app.deleteAccount("olive")).status).toBe(200);
  expect((await app.deleteAccount("olive")).status).toBe(200);

  expect((await getLoan(booked))?.status).toBe("declined");
  expect(await getTool()).toMatchObject({ isRemoved: true, description: "" });
  expect(await t.run((ctx) => ctx.db.get(olive.id))).toMatchObject({
    name: "Former member",
    email: "",
  });
  expect(await olive.as.query(api.users.getMe, {})).toBeNull();

  const members = await ada.as.query(api.users.listUsersForAdmin, firstPage);
  expect(members.page.map((member) => member.name)).not.toContain(
    "Former member",
  );
});

test("a borrower who deletes their account keeps the loan open but gets no reminders", async () => {
  const { t, ben, addLoan, getLoan, deleteAccount } = await setupWebhook();
  const overdue = await addLoan(ben, "2026-06-01", "2026-06-10");
  const upcoming = await addLoan(ben, "2026-06-20", "2026-06-22");
  await deleteAccount("ben");

  expect((await getLoan(overdue))?.status).toBe("approved");
  expect((await getLoan(upcoming))?.status).toBe("cancelled");
  const reminders = await t.query(internal.automation.getOverdueLoansInternal, {
    asOfDate: "2026-06-15",
  });
  expect(reminders).toEqual([]);
});
