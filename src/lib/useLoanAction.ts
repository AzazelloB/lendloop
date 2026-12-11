"use client";

import { useMutation } from "convex/react";
import { type Loan, useAppShell } from "@/components/AppContext";
import { getErrorMessage } from "@/lib/format";
import { updatePages } from "@/lib/updatePages";
import { api } from "../../convex/_generated/api";
import type { LoanAction } from "../../convex/lib/loanMachine";

const LOAN_LISTS = [
  api.loans.listMyRequests,
  api.loans.listIncomingRequests,
  api.loans.listAllForAdmin,
];

const RESULT: Record<LoanAction, { phase: Loan["phase"]; message: string }> = {
  approve: { phase: "upcoming", message: "Request approved." },
  decline: { phase: "declined", message: "Request declined." },
  cancel: { phase: "cancelled", message: "Request cancelled." },
  return: { phase: "returned", message: "Loan marked as returned." },
};

export function useLoanAction() {
  const { notify } = useAppShell();
  const act = useMutation(api.loans.act).withOptimisticUpdate(
    (store, { loanId, action }) => {
      for (const list of LOAN_LISTS) {
        updatePages(store, list, (loans) =>
          loans.map((loan) =>
            loan._id === loanId
              ? {
                  ...loan,
                  phase: RESULT[action].phase,
                  daysOverdue: 0,
                  actions: [],
                }
              : loan,
          ),
        );
      }
    },
  );

  return async (loan: Loan, action: LoanAction) => {
    const isBooked = loan.phase === "upcoming" || loan.phase === "waiting";
    try {
      await act({ loanId: loan._id, action });
      notify(isBooked ? "Booking cancelled." : RESULT[action].message);
    } catch (err) {
      notify(getErrorMessage(err), true);
    }
  };
}
