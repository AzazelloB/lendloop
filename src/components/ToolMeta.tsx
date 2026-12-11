"use client";

import { Award } from "lucide-react";
import { useState } from "react";

export function TrustedBadge() {
  return (
    <span
      title="Trusted Lender"
      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent"
    >
      <Award className="h-3.5 w-3.5" />
      Trusted
    </span>
  );
}

export function AvailabilityLabel({ isLentOut }: { isLentOut: boolean }) {
  return (
    <span
      className={`shrink-0 text-xs font-semibold ${
        isLentOut ? "text-amber-700 dark:text-amber-300" : "text-accent"
      }`}
    >
      {isLentOut ? "Lent out" : "Available"}
    </span>
  );
}

export function ToolDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={expanded}
      title={expanded ? "Show less" : "Show full description"}
      onClick={() => setExpanded((value) => !value)}
      className="block w-full text-left text-sm text-ink-secondary cursor-pointer"
    >
      <span
        className={`wrap-anywhere ${expanded ? "whitespace-pre-line" : "line-clamp-2"}`}
      >
        {text}
      </span>
    </button>
  );
}
