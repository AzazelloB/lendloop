"use client";

import type { ReactNode } from "react";
import type { Loan } from "@/components/AppContext";
import { AutomationTimeline } from "@/components/AutomationTimeline";
import { LoanActions } from "@/components/LoanActions";
import { formatDateRange, PHASE_BADGE } from "@/lib/format";

export function LoanCard({ loan, people }: { loan: Loan; people: ReactNode }) {
  const badge = PHASE_BADGE[loan.phase];

  return (
    <article className="flex flex-col rounded-xl border border-line-card bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h2
          title={loan.toolName}
          className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-ink wrap-anywhere"
        >
          {loan.toolName}
        </h2>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
          {loan.daysOverdue > 0 && ` ${loan.daysOverdue}d`}
        </span>
      </div>

      <div className="mt-2 flex min-h-8 flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-0.5 text-sm">
          <p className="whitespace-nowrap font-medium text-ink-secondary">
            {formatDateRange(loan.startDate, loan.endDate)}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 text-ink-muted">
            {people}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LoanActions loan={loan} />
        </div>
      </div>

      <AutomationTimeline events={loan.recentAutomation} />
    </article>
  );
}
