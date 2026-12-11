"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/useTheme";

const THEME_OPTIONS = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <fieldset
      aria-label="Theme"
      className="grid grid-cols-3 gap-0.5 rounded-lg bg-control p-0.5"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={theme === value}
          onClick={() => setTheme(value)}
          className={`inline-flex h-7 min-w-8 items-center justify-center rounded-md transition cursor-pointer ${
            theme === value
              ? "bg-panel text-ink"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </fieldset>
  );
}
