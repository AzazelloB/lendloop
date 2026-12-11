import { expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { firstPage, fixClock, setup } from "./helpers";

fixClock();

test("the public board returns only the name and category of available tools", async () => {
  const { t, ben, addLoan, drill } = await setup();
  const { page } = await t.query(api.tools.listPublic, firstPage);
  expect(page).toEqual([
    { _id: drill, name: "Drill", category: "power_tools" },
  ]);

  await addLoan(ben, "2026-06-10", "2026-06-20");
  await t.run((ctx) => ctx.db.patch(drill, { isLentOut: true }));
  expect((await t.query(api.tools.listPublic, firstPage)).page).toEqual([]);
});

test("signed-out visitors get nothing from member lists", async () => {
  const { t, ben, request } = await setup();
  await request(ben, "2026-06-20", "2026-06-22");
  for (const list of [
    api.tools.listCatalog,
    api.loans.listMyRequests,
    api.loans.listIncomingRequests,
  ]) {
    expect((await t.query(list, firstPage)).page).toEqual([]);
  }
});

test("members never receive another member's email, or loans they are not part of", async () => {
  const { olive, ben, cara, request } = await setup();
  await request(ben, "2026-06-20", "2026-06-22");

  const seen = await Promise.all([
    cara.as.query(api.tools.listCatalog, firstPage),
    ben.as.query(api.loans.listMyRequests, firstPage),
    olive.as.query(api.loans.listIncomingRequests, firstPage),
  ]);
  expect(seen.every(({ page }) => page.length === 1)).toBe(true);
  expect(JSON.stringify(seen)).not.toContain("@example.com");

  for (const list of [
    api.loans.listMyRequests,
    api.loans.listIncomingRequests,
  ]) {
    expect((await cara.as.query(list, firstPage)).page).toEqual([]);
  }
});

test("a member without a name is not shown as part of their email", async () => {
  const { t } = await setup();
  const jane = t.withIdentity({
    subject: "jane",
    email: "jane.doe1987@example.com",
    emailVerified: true,
  });
  await jane.mutation(api.users.syncCurrentUser, {});
  expect((await jane.query(api.users.getMe, {}))?.name).toBe("Neighbor");
});

test("raw delivery errors reach admins only", async () => {
  const { t, ben, olive, ada, request } = await setup();
  const loanId = await request(ben, "2026-06-20", "2026-06-22");
  const errorMessage = "550 mailbox olive@example.com is full";
  await t.mutation(internal.automation.recordAutomationEventInternal, {
    ...{ loanId, errorMessage, idempotencyKey: "k", status: "failed" },
    ...{ eventType: "request_created", summary: "Notification failed" },
  });

  const [mine, incoming, all] = await Promise.all([
    ben.as.query(api.loans.listMyRequests, firstPage),
    olive.as.query(api.loans.listIncomingRequests, firstPage),
    ada.as.query(api.loans.listAllForAdmin, firstPage),
  ]);
  expect(JSON.stringify([mine, incoming])).not.toContain("mailbox");
  expect(mine.page[0].recentAutomation[0].summary).toBe("Notification failed");
  expect(all.page[0].recentAutomation[0].errorMessage).toBe(errorMessage);
});
