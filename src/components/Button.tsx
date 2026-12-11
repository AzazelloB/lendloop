import type { ComponentProps } from "react";

const VARIANT_CLASS = {
  primary:
    "border-transparent bg-accent text-accent-ink font-semibold hover:bg-accent-hover",
  secondary:
    "border-line-card bg-control text-ink font-medium hover:border-line-strong",
  danger:
    "border-transparent bg-rose-600 text-white font-semibold hover:bg-rose-700",
} as const;

export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof VARIANT_CLASS }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-sm transition disabled:opacity-50 cursor-pointer ${VARIANT_CLASS[variant]} ${className}`}
    />
  );
}

export function IconButton({
  label,
  className = "hover:bg-control hover:text-ink",
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition cursor-pointer ${className}`}
    />
  );
}
