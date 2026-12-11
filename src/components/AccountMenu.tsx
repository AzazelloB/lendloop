"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { ChevronsUpDown, LogOut, Settings } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppShell } from "@/components/AppContext";
import { Avatar } from "@/components/Avatar";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { useEscape } from "@/lib/useEscape";

const ITEM_CLASS =
  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition cursor-pointer";

export function AccountMenu() {
  const { me } = useAppShell();
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEscape(close, open);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) close();
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open, close]);

  if (!user) {
    return (
      <div className="flex h-12 items-center gap-2.5 px-2 max-md:h-8 max-md:px-0">
        <span className="h-8 w-8 rounded-full bg-control" />
        <span className="h-3 w-24 rounded bg-control max-md:hidden" />
      </div>
    );
  }

  const name = me?.name || user.fullName || "Account";
  const roles = [
    me?.role === "admin" && "Admin",
    me?.isTrustedLender && "Trusted Lender",
  ].filter(Boolean);

  return (
    <div className="relative" ref={containerRef}>
      {open && (
        <div
          role="menu"
          aria-label="Account menu"
          className="absolute right-0 z-40 w-56 rounded-xl border border-line-strong bg-card p-1.5 shadow-xl max-md:top-full max-md:mt-2 md:bottom-full md:mb-2"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="truncate text-xs text-ink-muted">
              {user.primaryEmailAddress?.emailAddress}
            </p>
          </div>
          <div className="mb-1.5">
            <ThemeSwitcher />
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              openUserProfile();
            }}
            className={`${ITEM_CLASS} text-ink-secondary hover:bg-control hover:text-ink`}
          >
            <Settings className="h-4 w-4" />
            Manage account
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              void signOut();
            }}
            className={`${ITEM_CLASS} text-rose-700 hover:bg-rose-500/10 dark:text-rose-400`}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}

      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2.5 rounded-lg text-left transition cursor-pointer md:h-12 md:px-2 md:hover:bg-control/60"
      >
        <Avatar name={name} imageUrl={user.imageUrl} className="h-8 w-8" />
        <span className="min-w-0 flex-1 max-md:hidden">
          <span className="block truncate text-sm font-semibold text-ink">
            {name}
          </span>
          {roles.length > 0 && (
            <span className="block truncate text-xs text-ink-muted">
              {roles.join(", ")}
            </span>
          )}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-ink-muted max-md:hidden" />
      </button>
    </div>
  );
}
