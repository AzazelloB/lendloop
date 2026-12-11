"use client";

import { Inbox, Plus, Shield, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentProps, useState } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { useAppShell } from "@/components/AppContext";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { ViewerSlot } from "@/components/ViewerSlot";
import { formatCount } from "@/lib/format";

export function Sidebar() {
  const pathname = usePathname();
  const { me, navCounts } = useAppShell();
  const [pending, setPending] = useState({ from: "", to: "" });
  // Highlights the clicked page right away instead of when it finishes loading.
  const activePath = pending.from === pathname ? pending.to : pathname;
  const onNavigate = (to: string) => setPending({ from: pathname, to });

  const navItems = [
    { href: "/", label: "Tools", icon: Wrench },
    {
      href: "/requests",
      label: "Requests",
      icon: Inbox,
      count: navCounts?.pendingIncoming,
    },
    ...(me?.role === "admin"
      ? [{ href: "/admin", label: "Admin", icon: Shield, count: 0 }]
      : []),
  ];

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 px-3 py-3 md:w-60 md:gap-6 md:py-2 guest:md:w-full guest:md:flex-row guest:md:items-center">
      <div className="flex h-8 items-center justify-between md:mt-2 md:px-2 guest:md:mt-0">
        <NavLink
          href="/"
          onNavigate={onNavigate}
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-ink"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-ink">
            <Wrench className="h-3.5 w-3.5" />
          </span>
          LendLoop
        </NavLink>
      </div>

      <ViewerSlot
        member={
          <>
            <NavLink
              href="/?view=mine&new=1"
              onNavigate={() => onNavigate("/")}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line-strong text-sm font-semibold text-ink transition hover:bg-control max-md:hidden"
            >
              <Plus className="h-4 w-4" />
              List a tool
            </NavLink>

            <nav
              aria-label="Primary navigation"
              className="flex gap-1 max-md:-mx-3 max-md:overflow-x-auto max-md:px-3 md:flex-col"
            >
              {navItems.map(({ href, label, icon: Icon, count }) => (
                <NavLink
                  key={href}
                  href={href}
                  onNavigate={onNavigate}
                  aria-current={activePath === href ? "page" : undefined}
                  className={`flex h-9 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium transition ${
                    activePath === href
                      ? "bg-control text-ink"
                      : "text-ink-secondary hover:bg-control/60 hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                  {count !== undefined && count > 0 && (
                    <span className="ml-auto text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {formatCount(count)}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </>
        }
      />

      <div className="max-md:absolute max-md:right-3 max-md:top-3 md:mt-auto guest:md:ml-auto guest:md:mt-0">
        <ViewerSlot guest={<ThemeSwitcher />} member={<AccountMenu />} />
      </div>
    </aside>
  );
}

function NavLink({
  href,
  onNavigate,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
  onNavigate: (href: string) => void;
}) {
  return (
    <Link
      {...props}
      href={href}
      onClick={(e) => {
        onNavigate(href);
        // Already on this page: change the view without a page load.
        if (window.location.pathname === href.split("?")[0]) {
          e.preventDefault();
          window.history.pushState(null, "", href);
        }
      }}
    />
  );
}
