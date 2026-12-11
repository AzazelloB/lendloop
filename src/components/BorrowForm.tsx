"use client";

import { useMutation } from "convex/react";
import { type FormEvent, useState } from "react";
import type { CatalogTool } from "@/components/AppContext";
import { Button } from "@/components/Button";
import {
  formatDateRange,
  getErrorMessage,
  getTodayLocalIsoDate,
} from "@/lib/format";
import { INPUT_CLASS } from "@/lib/formStyles";
import { useEscape } from "@/lib/useEscape";
import { api } from "../../convex/_generated/api";

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getSuggestedStartDate(
  today: string,
  bookedRanges: Array<{ startDate: string; endDate: string }>,
): string {
  let candidate = today;
  for (const range of bookedRanges) {
    if (range.startDate <= candidate && range.endDate >= candidate) {
      candidate = addDaysIso(range.endDate, 1);
    }
  }
  return candidate;
}

export function BorrowForm({
  tool,
  onCancel,
  onSuccess,
}: {
  tool: CatalogTool;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const createRequest = useMutation(api.loans.createRequest);
  const today = getTodayLocalIsoDate();
  const upcomingRanges = tool.bookedRanges.filter((r) => r.endDate >= today);
  const initialDate = getSuggestedStartDate(today, tool.bookedRanges);

  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscape(onCancel);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createRequest({ toolId: tool._id, startDate, endDate });
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      <h2
        title={tool.name}
        className="truncate text-base font-semibold leading-snug tracking-tight text-ink"
      >
        {tool.name}
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-medium text-ink-secondary">
        <label className="min-w-0">
          From
          <input
            type="date"
            required
            min={today}
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (e.target.value > endDate) setEndDate(e.target.value);
            }}
            className={`${INPUT_CLASS} mt-1 h-8`}
          />
        </label>
        <label className="min-w-0">
          Return by
          <input
            type="date"
            required
            min={startDate || today}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`${INPUT_CLASS} mt-1 h-8`}
          />
        </label>
      </div>

      <div className="my-2 min-h-0 flex-1 overflow-y-auto text-xs">
        {error ? (
          <p role="alert" className="text-rose-700 dark:text-rose-400">
            {error}
          </p>
        ) : (
          <div className="text-amber-700 dark:text-amber-300">
            {upcomingRanges.length < tool.bookedRanges.length && (
              <p>Not returned yet, so approval has to wait until it is back.</p>
            )}
            {upcomingRanges.length > 0 && (
              <p>
                <span className="font-semibold">Reserved: </span>
                {upcomingRanges
                  .map((r) => formatDateRange(r.startDate, r.endDate))
                  .join(", ")}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex h-8 shrink-0 items-center justify-end gap-1.5">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          Send request
        </Button>
      </div>
    </form>
  );
}
