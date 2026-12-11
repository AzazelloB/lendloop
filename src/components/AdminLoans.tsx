"use client";

import type { Loan } from "@/components/AppContext";
import { FilterTab } from "@/components/FilterTab";
import { LoanCard } from "@/components/LoanCard";
import { PagedList } from "@/components/PagedList";
import { LOAN_GRID_CLASS } from "@/components/PageFrame";
import { setQueryParams } from "@/lib/setQueryParams";
import type { PagedQuery } from "@/lib/usePagedQuery";

const STATUS_FILTERS = [
  { value: undefined, label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "returned", label: "Returned" },
  { value: "declined", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export type LoanStatusFilter = (typeof STATUS_FILTERS)[number]["value"];

export function parseLoanStatus(value: string | null): LoanStatusFilter {
  return STATUS_FILTERS.find((opt) => opt.value === value)?.value;
}

export function LoanStatusFilters({ status }: { status: LoanStatusFilter }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto">
      {STATUS_FILTERS.map((opt) => (
        <FilterTab
          key={opt.label}
          active={opt.value === status}
          onClick={() => setQueryParams({ status: opt.value ?? null })}
        >
          {opt.label}
        </FilterTab>
      ))}
    </div>
  );
}

export function AdminLoans({ loans }: { loans: PagedQuery<Loan> }) {
  return (
    <PagedList
      list={loans}
      empty="No loans match this filter."
      gridClass={LOAN_GRID_CLASS}
      skeletonClass="h-36"
    >
      {(loan) => (
        <LoanCard
          key={loan._id}
          loan={loan}
          people={
            <>
              <span className="max-w-full truncate">
                Lender: {loan.ownerName}
              </span>
              <span className="max-w-full truncate">
                Borrower: {loan.borrowerName}
              </span>
            </>
          }
        />
      )}
    </PagedList>
  );
}
