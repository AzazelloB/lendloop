import type { ToolCategory, ToolCondition } from "../../convex/lib/constants";
import type { LoanPhase } from "../../convex/lib/loanMachine";

export const CATEGORY_OPTIONS: Array<{ value: ToolCategory; label: string }> = [
  { value: "power_tools", label: "Power Tools" },
  { value: "garden", label: "Garden" },
  { value: "kitchen", label: "Kitchen" },
  { value: "camping", label: "Camping" },
  { value: "automotive", label: "Automotive" },
  { value: "hand_tools", label: "Hand Tools" },
  { value: "other", label: "Other" },
];

export const CONDITION_OPTIONS: Array<{ value: ToolCondition; label: string }> =
  [
    { value: "like_new", label: "Like New" },
    { value: "good", label: "Good" },
    { value: "fair", label: "Fair" },
  ];

const NEUTRAL_BADGE = "bg-control text-ink-secondary";
const AMBER_BADGE = "bg-amber-500/15 text-amber-800 dark:text-amber-300";
const GREEN_BADGE = "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";

export const PHASE_BADGE: Record<
  LoanPhase,
  { label: string; className: string }
> = {
  pending: { label: "Pending", className: AMBER_BADGE },
  expired: { label: "Expired", className: NEUTRAL_BADGE },
  upcoming: { label: "Approved", className: GREEN_BADGE },
  waiting: { label: "Waiting for return", className: AMBER_BADGE },
  active: { label: "On loan", className: GREEN_BADGE },
  overdue: { label: "Overdue", className: "bg-rose-600 text-white" },
  returned: {
    label: "Returned",
    className: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  },
  declined: { label: "Declined", className: NEUTRAL_BADGE },
  cancelled: { label: "Cancelled", className: NEUTRAL_BADGE },
};

export function formatCategory(category: string): string {
  return (
    CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ?? category
  );
}

export function formatCondition(condition: string): string {
  return (
    CONDITION_OPTIONS.find((opt) => opt.value === condition)?.label ?? condition
  );
}

export function formatRelativeTime(
  timestampMs: number,
  nowMs = Date.now(),
): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "1 day ago";
  if (diffDays < 30) return `${diffDays} days ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return diffMonths === 1 ? "1 month ago" : `${diffMonths} months ago`;
}

export function formatCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

function formatDate(isoDate: string): string {
  const isThisYear = isoDate.startsWith(String(new Date().getFullYear()));
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: isThisYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString("en-US", {
    ...{ month: "short", day: "numeric", year: "numeric" },
    ...{ hour: "numeric", minute: "2-digit" },
  });
}

export function formatDateRange(startDate: string, endDate: string): string {
  return startDate === endDate
    ? formatDate(startDate)
    : `${formatDate(startDate)} to ${formatDate(endDate)}`;
}

export function getTodayLocalIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === "string") return data;
  }
  if (error instanceof Error) {
    const match = error.message.match(/Uncaught ConvexError:\s*(.+?)(?:\n|$)/);
    if (match?.[1]) return match[1].trim();
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
