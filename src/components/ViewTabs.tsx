import { formatCount } from "@/lib/format";
import { setQueryParams } from "@/lib/setQueryParams";

// The tab with no value is the default view, so its URL stays clean.
export function ViewTabs({
  active,
  tabs,
}: {
  active: string | null;
  tabs: Array<{
    label: string;
    value: string | null;
    count?: number;
    isUrgent?: boolean;
  }>;
}) {
  return (
    <div className="flex items-center gap-5">
      {tabs.map(({ label, value, count = 0, isUrgent }) => (
        <button
          key={label}
          type="button"
          aria-pressed={value === active}
          onClick={() => setQueryParams({ view: value, new: null })}
          className={`flex items-baseline gap-1.5 whitespace-nowrap text-lg font-semibold tracking-tight transition cursor-pointer max-md:text-base ${
            value === active ? "text-ink" : "text-ink-muted hover:text-ink"
          }`}
        >
          {label}
          {count > 0 && (
            <span
              className={`text-sm font-medium ${
                isUrgent
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-ink-muted"
              }`}
            >
              {formatCount(count)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
