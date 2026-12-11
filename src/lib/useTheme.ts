"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/bootScript";

export type ThemePreference = "system" | "light" | "dark";

function readTheme(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_KEY, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_KEY, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function setTheme(next: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(THEME_KEY));
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribe,
    readTheme,
    (): ThemePreference => "system",
  );
  return { theme, setTheme };
}
