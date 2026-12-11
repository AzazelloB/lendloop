import type { ComponentProps } from "react";

export function FilterTab({
  active,
  ...props
}: Omit<ComponentProps<"button">, "className"> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
        active
          ? "border-transparent bg-ink text-panel"
          : "border-line-card bg-card text-ink-secondary hover:border-line-strong hover:text-ink"
      }`}
    />
  );
}
