"use client";

import type { PaginatedQueryItem } from "convex/react";
import { DataTable } from "@/components/DataTable";
import { LoadMore } from "@/components/PagedList";
import { formatDateTime } from "@/lib/format";
import type { PagedQuery } from "@/lib/usePagedQuery";
import type { api } from "../../convex/_generated/api";

export type AuditEvent = PaginatedQueryItem<typeof api.audit.listForAdmin>;

const ACTION_LABEL: Record<AuditEvent["action"], string> = {
  approve: "Approved request",
  decline: "Declined request",
  cancel: "Cancelled request",
  return: "Marked returned",
  remove_tool: "Removed listing",
  grant_trusted: "Granted Trusted Lender",
  revoke_trusted: "Revoked Trusted Lender",
  delete_account: "Deleted account",
};

export function AdminActivity({ events }: { events: PagedQuery<AuditEvent> }) {
  if (events.items.length === 0 && !events.isLoadingFirstPage) {
    return (
      <p className="py-16 text-center text-sm text-ink-muted">
        No activity yet.
      </p>
    );
  }
  return (
    <>
      <DataTable
        columns={["Member", "Action", "Subject", "Time"]}
        isLoading={events.isLoadingFirstPage}
      >
        {events.items.map((event) => (
          <tr key={event._id} className="transition hover:bg-control/40">
            <td className="max-w-48 px-4 py-2.5">
              <div
                title={event.actorName}
                className="truncate font-medium text-ink"
              >
                {event.actorName}
              </div>
              <div className="text-xs text-ink-muted capitalize">
                {event.actorRole}
              </div>
            </td>
            <td className="whitespace-nowrap px-4 py-2.5 text-ink-secondary">
              {ACTION_LABEL[event.action]}
            </td>
            <td
              title={event.subject ?? undefined}
              className="max-w-xs truncate px-4 py-2.5 text-ink-secondary"
            >
              {event.subject}
            </td>
            <td className="whitespace-nowrap px-4 py-2.5 text-right text-ink-muted">
              {formatDateTime(event.createdAt)}
            </td>
          </tr>
        ))}
      </DataTable>
      <LoadMore list={events} />
    </>
  );
}
