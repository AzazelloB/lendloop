"use client";

import { Check, CheckCircle2, X } from "lucide-react";
import { useState } from "react";
import type { Loan } from "@/components/AppContext";
import { Button } from "@/components/Button";
import { useLoanAction } from "@/lib/useLoanAction";
import type { LoanAction } from "../../convex/lib/loanMachine";

const ICONS = {
  approve: Check,
  decline: X,
  cancel: X,
  return: CheckCircle2,
} satisfies Record<LoanAction, typeof Check>;

function getLabel(action: LoanAction, phase: Loan["phase"]): string {
  if (action === "approve") return "Approve";
  if (action === "return") return "Mark returned";
  if (phase === "upcoming" || phase === "waiting") return "Cancel booking";
  return action === "decline" ? "Decline" : "Cancel request";
}

export function LoanActions({ loan }: { loan: Loan }) {
  const runAction = useLoanAction();
  const [isBusy, setIsBusy] = useState(false);

  return loan.actions.map((action) => {
    const Icon = ICONS[action];
    return (
      <Button
        key={action}
        variant={action === "approve" ? "primary" : "secondary"}
        disabled={isBusy}
        onClick={async () => {
          setIsBusy(true);
          await runAction(loan, action);
          setIsBusy(false);
        }}
      >
        <Icon className="h-3.5 w-3.5" />
        {getLabel(action, loan.phase)}
      </Button>
    );
  });
}
