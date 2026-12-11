/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import type { LoanAction } from "../convex/lib/loanMachine";
import schema from "../convex/schema";

const modules = import.meta.glob([
  "../convex/**/*.ts",
  "../convex/_generated/*.js",
]);

export const TODAY = "2026-06-15";

export function fixClock() {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(`${TODAY}T10:00:00Z`);
    vi.stubEnv("ADMIN_CLERK_IDS", "ada");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
}

// Olive owns one drill, Ben and Cara borrow, Ada is an admin.
export async function setup() {
  const t = convexTest(schema, modules);

  async function addUser(name: string) {
    const id = await t.run((ctx) =>
      ctx.db.insert("users", {
        clerkId: name,
        name,
        email: `${name}@example.com`,
        isTrustedLender: false,
        createdAt: 0,
        updatedAt: 0,
      }),
    );
    return { id, as: t.withIdentity({ subject: name }) };
  }

  const olive = await addUser("olive");
  const ben = await addUser("ben");
  const cara = await addUser("cara");
  const ada = await addUser("ada");
  const drill = await olive.as.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "A cordless drill",
  });

  const request = (user: typeof ben, startDate: string, endDate: string) =>
    user.as.mutation(api.loans.createRequest, {
      toolId: drill,
      startDate,
      endDate,
    });
  const act = (user: typeof ben, loanId: Id<"loans">, action: LoanAction) =>
    user.as.mutation(api.loans.act, { loanId, action });

  // Inserts a loan directly, for states that take days to reach.
  const addLoan = (
    borrower: typeof ben,
    startDate: string,
    endDate: string,
    status: Doc<"loans">["status"] = "approved",
  ) =>
    t.run((ctx) =>
      ctx.db.insert("loans", {
        toolId: drill,
        toolNameSnapshot: "Drill",
        ownerId: olive.id,
        borrowerId: borrower.id,
        startDate,
        endDate,
        status,
        reminderCount: 0,
        createdAt: 0,
        updatedAt: 0,
      }),
    );

  const getLoan = (loanId: Id<"loans">) => t.run((ctx) => ctx.db.get(loanId));
  const getTool = () => t.run((ctx) => ctx.db.get(drill));

  return {
    ...{ t, olive, ben, cara, ada, drill },
    ...{ request, act, addLoan, getLoan, getTool },
  };
}

export const firstPage = { paginationOpts: { numItems: 20, cursor: null } };
