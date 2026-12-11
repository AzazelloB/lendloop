import { describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { firstPage, fixClock, setup } from "./helpers";

fixClock();

describe("state machine", () => {
  // [status, start, end, phase, owner's actions, borrower's actions]
  test.each([
    ["pending", "06-20", "06-22", "pending", ["approve", "decline"], "cancel"],
    ["pending", "06-01", "06-05", "expired", ["decline"], "cancel"],
    ["approved", "06-20", "06-22", "upcoming", ["decline"], "cancel"],
    ["approved", "06-15", "06-15", "active", ["return"], null],
    ["approved", "06-01", "06-14", "overdue", ["return"], null],
    ["returned", "06-01", "06-05", "returned", [], null],
    ["declined", "06-20", "06-22", "declined", [], null],
    ["cancelled", "06-20", "06-22", "cancelled", [], null],
  ] as const)(
    "%s from %s to %s is %s",
    async (status, start, end, phase, ownerActions, borrowerAction) => {
      const { olive, ben, addLoan, act } = await setup();
      const loanId = await addLoan(ben, `2026-${start}`, `2026-${end}`, status);
      const incoming = await olive.as.query(
        api.loans.listIncomingRequests,
        firstPage,
      );
      const mine = await ben.as.query(api.loans.listMyRequests, firstPage);

      expect(incoming.page[0]).toMatchObject({ phase, actions: ownerActions });
      expect(mine.page[0].actions).toEqual(
        borrowerAction ? [borrowerAction] : [],
      );

      // The server must reject exactly what the buttons do not offer.
      for (const action of ["approve", "decline", "return"] as const) {
        if (!(ownerActions as readonly string[]).includes(action)) {
          await expect(act(olive, loanId, action)).rejects.toThrow(
            `Cannot ${action} a loan that is ${phase}`,
          );
        }
      }
    },
  );
});

describe("bookings", () => {
  test("overlapping dates cannot be requested or approved twice", async () => {
    const { olive, ben, cara, ada, request, act, getLoan } = await setup();
    const first = await request(ben, "2026-06-20", "2026-06-22");
    const second = await request(cara, "2026-06-22", "2026-06-25");
    await act(olive, first, "approve");

    await expect(act(olive, second, "approve")).rejects.toThrow(
      "Date conflict",
    );
    expect((await getLoan(second))?.status).toBe("pending");
    await expect(request(ada, "2026-06-21", "2026-06-21")).rejects.toThrow(
      "already reserved",
    );

    const next = await request(ada, "2026-06-23", "2026-06-24");
    await act(olive, next, "approve");
    expect((await getLoan(next))?.status).toBe("approved");
  });

  test("a tool that is overdue can be requested, but not approved until it is back", async () => {
    const { olive, ben, cara, addLoan, request, act, getLoan } = await setup();
    const overdue = await addLoan(ben, "2026-06-01", "2026-06-10");
    const next = await request(cara, "2026-06-20", "2026-06-22");

    await expect(act(olive, next, "approve")).rejects.toThrow(
      "not been returned yet",
    );
    await act(olive, overdue, "return");
    await act(olive, next, "approve");
    expect((await getLoan(next))?.status).toBe("approved");
  });

  test("cancelling an approved booking frees its dates", async () => {
    const { olive, ben, cara, request, act, getLoan } = await setup();
    const first = await request(ben, "2026-06-15", "2026-06-22");
    const second = await request(cara, "2026-06-20", "2026-06-25");
    await act(olive, first, "approve");
    await expect(act(ben, first, "cancel")).rejects.toThrow("active");

    const third = await request(ben, "2026-06-28", "2026-06-30");
    await act(olive, third, "approve");
    await act(ben, third, "cancel");
    expect((await getLoan(third))?.status).toBe("cancelled");
    await request(cara, "2026-06-28", "2026-06-30");
    expect((await getLoan(second))?.status).toBe("pending");
  });

  test.each([
    ["2026-06-15T13:00:00Z", "2026-06-14", false],
    // 20:00 on June 14 in Los Angeles
    ["2026-06-15T03:00:00Z", "2026-06-14", true],
    ["2026-06-15T03:00:00Z", "2026-06-13", false],
  ])(
    "at %s a loan starting %s is allowed: %s",
    async (now, start, isAllowed) => {
      const { olive, ben, request, act, getLoan } = await setup();
      vi.setSystemTime(now);
      if (!isAllowed) {
        await expect(request(ben, start, "2026-06-16")).rejects.toThrow(
          "in the past",
        );
        return;
      }
      const loanId = await request(ben, start, start);
      await act(olive, loanId, "approve");
      expect((await getLoan(loanId))?.status).toBe("approved");
    },
  );
});

describe("availability", () => {
  test("follows approval, the start date, and the return", async () => {
    const { t, olive, ben, request, act, getTool } = await setup();
    const loanId = await request(ben, "2026-06-20", "2026-06-22");
    await act(olive, loanId, "approve");
    expect((await getTool())?.isLentOut).toBe(false);

    vi.setSystemTime("2026-06-20T00:00:01Z");
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await getTool())?.isLentOut).toBe(true);

    await act(olive, loanId, "return");
    expect((await getTool())?.isLentOut).toBe(false);
  });

  test("removing a tool declines open requests, but not while it is out on loan", async () => {
    const { olive, ben, cara, drill, ...app } = await setup();
    const out = await app.addLoan(ben, "2026-06-10", "2026-06-18");
    const booked = await app.addLoan(cara, "2026-06-20", "2026-06-22");
    const pending = await app.request(cara, "2026-06-25", "2026-06-26");
    const remove = () => olive.as.mutation(api.tools.remove, { toolId: drill });

    await expect(remove()).rejects.toThrow("out on loan");
    expect((await app.getLoan(booked))?.status).toBe("approved");

    await app.act(olive, out, "return");
    await remove();
    expect((await app.getLoan(booked))?.status).toBe("declined");
    expect((await app.getLoan(pending))?.status).toBe("declined");
  });
});

test("a member can send ten requests a day, even when they cancel them", async () => {
  const { ben, cara, request, act } = await setup();
  for (let i = 0; i < 10; i++) {
    await act(ben, await request(ben, "2026-06-20", "2026-06-21"), "cancel");
  }
  await expect(request(ben, "2026-06-20", "2026-06-21")).rejects.toThrow(
    "10 requests a day",
  );
  await request(cara, "2026-06-20", "2026-06-21");

  vi.advanceTimersByTime(24 * 60 * 60 * 1000);
  await request(ben, "2026-06-20", "2026-06-21");
});
