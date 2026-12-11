"use client";

import { type PaginatedQueryItem, useMutation } from "convex/react";
import { useState } from "react";
import { useAppShell } from "@/components/AppContext";
import { Button } from "@/components/Button";
import { DataTable } from "@/components/DataTable";
import { LoadMore } from "@/components/PagedList";
import { TrustedBadge } from "@/components/ToolMeta";
import { formatCount, getErrorMessage } from "@/lib/format";
import { updatePages } from "@/lib/updatePages";
import type { PagedQuery } from "@/lib/usePagedQuery";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export type Member = PaginatedQueryItem<typeof api.users.listUsersForAdmin>;

export function AdminMembers({ members }: { members: PagedQuery<Member> }) {
  const { notify } = useAppShell();
  const [busyId, setBusyId] = useState<Id<"users"> | null>(null);

  const setTrustedLender = useMutation(
    api.users.setTrustedLender,
  ).withOptimisticUpdate((store, { userId, isTrustedLender }) =>
    updatePages(store, api.users.listUsersForAdmin, (users) =>
      users.map((user) =>
        user._id === userId ? { ...user, isTrustedLender } : user,
      ),
    ),
  );

  async function toggleTrusted(member: Member) {
    const isTrustedLender = !member.isTrustedLender;
    setBusyId(member._id);
    try {
      await setTrustedLender({ userId: member._id, isTrustedLender });
      notify(
        isTrustedLender
          ? `${member.name} marked as Trusted Lender.`
          : `Removed Trusted Lender from ${member.name}.`,
      );
    } catch (err) {
      notify(getErrorMessage(err), true);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <DataTable
        columns={["Member", "Role", "Listings", "Completed", "Trusted Lender"]}
        isLoading={members.isLoadingFirstPage}
      >
        {members.items.map((member) => (
          <tr key={member._id} className="transition hover:bg-control/40">
            <td className="max-w-xs px-4 py-2.5">
              <div className="flex items-center gap-1.5 font-medium text-ink">
                <span title={member.name} className="truncate">
                  {member.name}
                </span>
                {member.isTrustedLender && <TrustedBadge />}
              </div>
              <div
                title={member.email}
                className="truncate text-xs text-ink-muted"
              >
                {member.email}
              </div>
            </td>
            <td
              className={`px-4 py-2.5 capitalize ${
                member.role === "admin"
                  ? "font-medium text-ink"
                  : "text-ink-secondary"
              }`}
            >
              {member.role}
            </td>
            <td className="px-4 py-2.5 text-ink-secondary">
              {formatCount(member.listingCount)}
            </td>
            <td className="px-4 py-2.5 text-ink-secondary">
              {formatCount(member.completedLends)}
            </td>
            <td className="px-4 py-2.5 text-right">
              <Button
                disabled={busyId === member._id}
                onClick={() => toggleTrusted(member)}
              >
                {member.isTrustedLender ? "Revoke" : "Mark Trusted"}
              </Button>
            </td>
          </tr>
        ))}
      </DataTable>
      <LoadMore list={members} />
    </>
  );
}
