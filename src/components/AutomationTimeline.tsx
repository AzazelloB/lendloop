"use client";

import { AlertTriangle, Check, Clock } from "lucide-react";
import type { Loan } from "@/components/AppContext";
import { formatRelativeTime } from "@/lib/format";

const STATUS_ICON = {
  sent: { icon: Check, className: "text-accent" },
  failed: {
    icon: AlertTriangle,
    className: "text-rose-700 dark:text-rose-400",
  },
  skipped: { icon: Clock, className: "text-amber-700 dark:text-amber-300" },
};

export function AutomationTimeline({
  events,
}: {
  events: Loan["recentAutomation"];
}) {
  if (events.length === 0) return null;

  return (
    <ul
      aria-label="Automation activity"
      className="mt-4 space-y-1.5 border-t border-line-card pt-3 text-xs"
    >
      {events.map((event) => {
        const { icon: Icon, className } = STATUS_ICON[event.status];
        return (
          <li key={event._id} className="flex items-start gap-2">
            <Icon className={`mt-px h-3.5 w-3.5 shrink-0 ${className}`} />
            <div className="min-w-0 flex-1 text-ink-secondary">
              <p
                className={`wrap-anywhere ${event.status === "failed" ? `font-medium ${className}` : ""}`}
              >
                {event.summary}
              </p>
              {event.errorMessage && (
                <p
                  title={event.errorMessage}
                  className="line-clamp-2 text-ink-muted wrap-anywhere"
                >
                  {event.errorMessage}
                </p>
              )}
            </div>
            <time className="shrink-0 text-ink-muted">
              {formatRelativeTime(event.updatedAt)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
