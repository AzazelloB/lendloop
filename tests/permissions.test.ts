import { describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { firstPage, fixClock, setup } from "./helpers";

fixClock();

const EDIT = {
  name: "Renamed",
  category: "garden",
  condition: "fair",
  description: "Changed by someone",
} as const;

describe("listings", () => {
  test("only the owner can edit a tool, not even an admin", async () => {
    const { olive, ben, ada, drill, getTool } = await setup();
    for (const user of [ben, ada]) {
      await expect(
        user.as.mutation(api.tools.update, { toolId: drill, ...EDIT }),
      ).rejects.toThrow("only edit your own");
    }
    await olive.as.mutation(api.tools.update, { toolId: drill, ...EDIT });
    expect((await getTool())?.name).toBe("Renamed");
  });

  test("a tool can be removed by its owner or an admin, nobody else", async () => {
    const { ben, ada, drill, getTool } = await setup();
    await expect(
      ben.as.mutation(api.tools.remove, { toolId: drill }),
    ).rejects.toThrow("only remove your own");
    await ada.as.mutation(api.tools.remove, { toolId: drill });
    expect((await getTool())?.isRemoved).toBe(true);
  });
});

describe("loans", () => {
  test.each([
    ["approve", "ben"],
    ["approve", "cara"],
    ["approve", "ada"],
    ["decline", "ben"],
    ["decline", "ada"],
    ["cancel", "olive"],
    ["cancel", "cara"],
  ] as const)("%s is forbidden for %s", async (action, name) => {
    const app = await setup();
    const loanId = await app.request(app.ben, "2026-06-20", "2026-06-22");
    await expect(app.act(app[name], loanId, action)).rejects.toThrow(
      "Forbidden",
    );
    expect((await app.getLoan(loanId))?.status).toBe("pending");
  });

  test("a borrower cannot mark a loan returned, an admin can", async () => {
    const { ben, ada, addLoan, act, getLoan } = await setup();
    const loanId = await addLoan(ben, "2026-06-10", "2026-06-20");
    await expect(act(ben, loanId, "return")).rejects.toThrow("Forbidden");
    await act(ada, loanId, "return");
    expect((await getLoan(loanId))?.status).toBe("returned");
  });

  test("nobody can borrow their own tool", async () => {
    const { olive, request } = await setup();
    await expect(request(olive, "2026-06-20", "2026-06-21")).rejects.toThrow(
      "your own tool",
    );
  });
});

describe("admin", () => {
  test("removing someone from the admin settings revokes access", async () => {
    const { ada } = await setup();
    await ada.as.query(api.users.listUsersForAdmin, firstPage);
    vi.stubEnv("ADMIN_CLERK_IDS", "");
    await expect(
      ada.as.query(api.users.listUsersForAdmin, firstPage),
    ).rejects.toThrow("admin role required");
  });

  test("an unverified email on the admin list gives no access", async () => {
    vi.stubEnv("ADMIN_EMAILS", "ben@example.com");
    const { t } = await setup();
    const me = (emailVerified: boolean) =>
      t
        .withIdentity({
          subject: "ben",
          email: "ben@example.com",
          emailVerified,
        })
        .query(api.users.getMe, {});
    expect((await me(false))?.role).toBe("user");
    expect((await me(true))?.role).toBe("admin");
  });

  test("the audit log records who did what, and only admins can read it", async () => {
    const { ben, olive, ada, request, addLoan, act } = await setup();
    await act(olive, await request(ben, "2026-06-20", "2026-06-22"), "approve");
    vi.advanceTimersByTime(1000);
    await act(ada, await addLoan(ben, "2026-06-01", "2026-06-10"), "return");
    vi.advanceTimersByTime(1000);
    await ada.as.mutation(api.users.setTrustedLender, {
      userId: olive.id,
      isTrustedLender: true,
    });

    const { page } = await ada.as.query(api.audit.listForAdmin, firstPage);
    expect(page).toMatchObject([
      { action: "grant_trusted", actorName: "ada", subject: "olive" },
      { action: "return", actorName: "ada", actorRole: "admin" },
      { action: "approve", actorName: "olive", actorRole: "lender" },
    ]);
    await expect(
      olive.as.query(api.audit.listForAdmin, firstPage),
    ).rejects.toThrow("admin role required");
  });

  test("members cannot list all loans or users, or mark anyone trusted", async () => {
    const { ben } = await setup();
    await expect(
      ben.as.query(api.loans.listAllForAdmin, firstPage),
    ).rejects.toThrow("admin role required");
    await expect(
      ben.as.query(api.users.listUsersForAdmin, firstPage),
    ).rejects.toThrow("admin role required");
    await expect(
      ben.as.mutation(api.users.setTrustedLender, {
        userId: ben.id,
        isTrustedLender: true,
      }),
    ).rejects.toThrow("admin role required");
  });
});

describe("profile sync", () => {
  test("an unverified email is rejected", async () => {
    const { t } = await setup();
    const identity = { subject: "new", email: "new@example.com" };
    await expect(
      t
        .withIdentity({ ...identity, emailVerified: false })
        .mutation(api.users.syncCurrentUser, {}),
    ).rejects.toThrow("verified email");
  });
});
