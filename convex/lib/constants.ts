export const TOOL_CATEGORIES = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "automotive",
  "hand_tools",
  "other",
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const TOOL_CONDITIONS = ["like_new", "good", "fair"] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

// Returned until a new member's profile exists, so lists can load in parallel with the profile instead of after it.
export const EMPTY_PAGE = { page: [], isDone: true, continueCursor: "" };

// Every request emails the lender, so this also limits how often one member can email another.
export const MAX_REQUESTS_PER_DAY = 10;

// Demo members live on a reserved domain that never receives mail, so emailing them would only bounce.
export const DEMO_EMAIL_DOMAIN = "lendloop.example.com";

export function isDemoEmail(email: string): boolean {
  return email.endsWith(`@${DEMO_EMAIL_DOMAIN}`);
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateStr: string): boolean {
  if (!ISO_DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function todayUtcIsoDate(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

// True once a date has ended everywhere. The last time zone to finish a day is UTC-12.
export function isDateOver(isoDate: string, now = Date.now()): boolean {
  return isoDate < todayUtcIsoDate(now - 12 * 60 * 60 * 1000);
}

export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function daysBetweenIsoDates(earlier: string, later: string): number {
  const startMs = Date.parse(`${earlier}T00:00:00Z`);
  const endMs = Date.parse(`${later}T00:00:00Z`);
  return Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24));
}

export function buildOverdueReminderKey(
  loanId: string,
  reminderDate: string,
): string {
  return `overdue:${loanId}:${reminderDate}`;
}
