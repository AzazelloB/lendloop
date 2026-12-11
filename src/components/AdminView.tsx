"use client";

import { useSearchParams } from "next/navigation";
import { AdminActivity } from "@/components/AdminActivity";
import {
  AdminLoans,
  type LoanStatusFilter,
  LoanStatusFilters,
  parseLoanStatus,
} from "@/components/AdminLoans";
import { AdminMembers } from "@/components/AdminMembers";
import { useAppShell } from "@/components/AppContext";
import { PageFrame } from "@/components/PageFrame";
import { ViewTabs } from "@/components/ViewTabs";
import {
  ACTIVITY_PER_PAGE,
  LOANS_PER_PAGE,
  MEMBERS_PER_PAGE,
} from "@/lib/pageSizes";
import { usePagedQuery } from "@/lib/usePagedQuery";
import { api } from "../../convex/_generated/api";

export function AdminView({
  view = null,
  status,
}: {
  view?: string | null;
  status?: LoanStatusFilter;
}) {
  const { me } = useAppShell();
  const isAdmin = me?.role === "admin";
  const loans = usePagedQuery(
    api.loans.listAllForAdmin,
    isAdmin ? { status } : "skip",
    LOANS_PER_PAGE,
  );
  const members = usePagedQuery(
    api.users.listUsersForAdmin,
    isAdmin ? {} : "skip",
    MEMBERS_PER_PAGE,
  );
  const activity = usePagedQuery(
    api.audit.listForAdmin,
    isAdmin ? {} : "skip",
    ACTIVITY_PER_PAGE,
  );

  if (me?.role === "user") {
    return (
      <PageFrame title="Admin">
        <p className="py-16 text-center text-sm text-ink-muted">
          This page is for admins only.
        </p>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      title={
        <ViewTabs
          active={view}
          tabs={[
            { label: "All loans", value: null },
            { label: "Members", value: "members" },
            { label: "Activity", value: "activity" },
          ]}
        />
      }
      toolbar={view === null && <LoanStatusFilters status={status} />}
    >
      {view === null && <AdminLoans loans={loans} />}
      {view === "members" && <AdminMembers members={members} />}
      {view === "activity" && <AdminActivity events={activity} />}
    </PageFrame>
  );
}

export function AdminFromUrl() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view");
  return (
    <AdminView
      view={view === "members" || view === "activity" ? view : null}
      status={parseLoanStatus(searchParams.get("status"))}
    />
  );
}
