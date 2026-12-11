"use client";

import { useAppShell } from "@/components/AppContext";
import { LoanCard } from "@/components/LoanCard";
import { PagedList } from "@/components/PagedList";
import { LOAN_GRID_CLASS } from "@/components/PageFrame";

export function IncomingRequests() {
  const { incomingRequests } = useAppShell();

  return (
    <PagedList
      list={incomingRequests}
      empty="No incoming requests yet."
      gridClass={LOAN_GRID_CLASS}
      skeletonClass="h-36"
    >
      {(loan) => (
        <LoanCard
          key={loan._id}
          loan={loan}
          people={
            <span className="max-w-full truncate">{loan.borrowerName}</span>
          }
        />
      )}
    </PagedList>
  );
}
