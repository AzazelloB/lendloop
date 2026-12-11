"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { AppProvider, useAppShell } from "@/components/AppContext";
import { Sidebar } from "@/components/Sidebar";

function ShellFrame({ children }: { children: ReactNode }) {
  const { toast, dismissToast, syncError } = useAppShell();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-outer text-ink md:flex-row md:p-2 md:pl-0 guest:md:flex-col guest:md:pl-2">
      <Sidebar />

      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden border-line-card bg-panel max-md:border-t md:rounded-2xl md:border">
        {syncError && (
          <p
            role="alert"
            className="shrink-0 border-b border-rose-500/30 bg-rose-500/10 px-6 py-2 text-sm text-rose-700 dark:text-rose-400 wrap-anywhere"
          >
            Profile sync error: {syncError}
          </p>
        )}

        {children}

        {toast && (
          <div
            role="status"
            className="absolute inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-panel shadow-xl"
          >
            <span className="min-w-0 wrap-anywhere">
              {toast.isError && "Error: "}
              {toast.message}
            </span>
            <button
              type="button"
              onClick={dismissToast}
              className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <ShellFrame>{children}</ShellFrame>
    </AppProvider>
  );
}
