"use client";

import { useAppShell } from "@/components/AppContext";
import { LoanCard } from "@/components/LoanCard";
import { PagedList } from "@/components/PagedList";
import { LOAN_GRID_CLASS } from "@/components/PageFrame";
import { TrustedBadge } from "@/components/ToolMeta";

export function MyRequests() {
  const { myRequests } = useAppShell();

  return (
    <PagedList
      list={myRequests}
      empty="No borrow requests yet."
      gridClass={LOAN_GRID_CLASS}
      skeletonClass="h-36"
    >
      {(loan) => (
        <LoanCard
          key={loan._id}
          loan={loan}
          people={
            <>
              <span className="max-w-full truncate">{loan.ownerName}</span>
              {loan.ownerIsTrustedLender && <TrustedBadge />}
            </>
          }
        />
      )}
    </PagedList>
  );
}
