import type { Doc } from "../_generated/dataModel";
import { dateRangesOverlap, isDateOver, todayUtcIsoDate } from "./constants";

type LoanStatus = Doc<"loans">["status"];
type LoanDates = Pick<Doc<"loans">, "startDate" | "endDate">;
type LoanState = LoanDates & Pick<Doc<"loans">, "_id" | "status">;

// What a loan means today. The database stores only the decision (status): dates and the tool's other loans decide the rest.
export type LoanPhase =
  | "pending"
  | "expired"
  | "upcoming"
  | "waiting"
  | "active"
  | "overdue"
  | "returned"
  | "declined"
  | "cancelled";

export type LoanActor = "owner" | "borrower" | "admin";

export const LOAN_ACTIONS = ["approve", "decline", "cancel", "return"] as const;
export type LoanAction = (typeof LOAN_ACTIONS)[number];

interface Transition {
  from: LoanPhase[];
  by: LoanActor[];
  to: LoanStatus;
  event:
    | "request_approved"
    | "request_declined"
    | "request_cancelled"
    | "loan_returned";
}

const NOT_HANDED_OVER: LoanPhase[] = [
  "pending",
  "expired",
  "upcoming",
  "waiting",
];

export function isHandedOver(phase: LoanPhase): boolean {
  return phase === "active" || phase === "overdue";
}

export const TRANSITIONS: Record<LoanAction, Transition> = {
  approve: {
    from: ["pending"],
    by: ["owner"],
    to: "approved",
    event: "request_approved",
  },
  decline: {
    from: NOT_HANDED_OVER,
    by: ["owner"],
    to: "declined",
    event: "request_declined",
  },
  cancel: {
    from: NOT_HANDED_OVER,
    by: ["borrower"],
    to: "cancelled",
    event: "request_cancelled",
  },
  return: {
    from: ["active", "overdue"],
    by: ["owner", "admin"],
    to: "returned",
    event: "loan_returned",
  },
};

export function getLoanPhase(
  loan: LoanState,
  approvedForTool: LoanState[],
  now: number,
): LoanPhase {
  if (loan.status === "pending") {
    return isDateOver(loan.endDate, now) ? "expired" : "pending";
  }
  if (loan.status !== "approved") return loan.status;

  const today = todayUtcIsoDate(now);
  if (loan.startDate > today) return "upcoming";

  const isStillWithSomeoneElse = approvedForTool.some(
    (other) => other._id !== loan._id && other.startDate < loan.startDate,
  );
  if (isStillWithSomeoneElse) return "waiting";
  return loan.endDate < today ? "overdue" : "active";
}

export function getAvailableActions(
  phase: LoanPhase,
  actors: LoanActor[],
): LoanAction[] {
  return LOAN_ACTIONS.filter((action) => {
    const { from, by } = TRANSITIONS[action];
    return from.includes(phase) && by.some((actor) => actors.includes(actor));
  });
}

// A loan past its return date has no known end, so it blocks every new approval until the tool is back.
export function findBlockingLoan<Loan extends LoanDates>(
  range: LoanDates,
  approvedForTool: Loan[],
  now: number,
): Loan | undefined {
  const today = todayUtcIsoDate(now);
  return approvedForTool.find(
    (other) =>
      other.endDate < today ||
      dateRangesOverlap(
        range.startDate,
        range.endDate,
        other.startDate,
        other.endDate,
      ),
  );
}
