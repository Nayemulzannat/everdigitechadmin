"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { SidebarNav } from "./sidebar-nav";
import { UserCard, type CurrentUser } from "./user-card";
import { UserMenu } from "./user-menu";
import { SIDEBAR_ID, useSidebarCollapsed } from "./use-sidebar-expanded";

interface Tooltip {
  label: string;
  top: number;
  left: number;
}

/**
 * Desktop sidebar (hidden below lg; the mobile drawer takes over there). Full 256px by default; the top-bar toggle
 * shrinks it to a 72px icon rail (labels as tooltips) and back. The choice is remembered.
 */
export function Sidebar({ user }: { user: CurrentUser }) {
  const [collapsed] = useSidebarCollapsed();
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);

  // Tooltips use fixed positioning: the rail scrolls, which would clip an absolutely positioned tooltip.
  function onItemHint(label: string, target: HTMLElement | null) {
    if (!target || !collapsed) {
      setTooltip((current) => (current?.label === label || !target ? null : current));
      return;
    }
    const rect = target.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
  }

  return (
    <div className={cn("relative hidden shrink-0 lg:block motion-safe:transition-[width] motion-safe:duration-200", collapsed ? "w-18" : "w-64")}>
      <aside
        id={SIDEBAR_ID}
        aria-label="Sidebar"
        onScroll={() => setTooltip(null)}
        className={cn(
          "sticky top-0 z-30 flex h-dvh flex-col gap-[22px] overflow-y-auto overscroll-contain border-r border-border bg-surface py-5",
          "[scrollbar-width:thin] motion-safe:transition-[width] motion-safe:duration-200",
          collapsed ? "w-18 px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "w-64 px-3.5",
        )}
      >
        <div className={cn("flex border-b border-divider pt-1 pb-3", collapsed ? "justify-center" : "px-2")}>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-nav no-underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {collapsed ? <Logo markOnly /> : <Logo />}
          </Link>
        </div>

        <SidebarNav collapsed={collapsed} onItemHint={onItemHint} className="grow" />

        <UserMenu user={user} placement="top-start" aria-label={`Account: ${user.name}`} className="flex w-full flex-col">
          <UserCard user={user} collapsed={collapsed} className="transition-colors hover:border-input-border" />
        </UserMenu>
      </aside>

      {tooltip ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 -translate-y-1/2 rounded-lg bg-text px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-on-primary shadow-lg"
          style={{ top: tooltip.top, left: tooltip.left }}
        >
          {tooltip.label}
        </div>
      ) : null}
    </div>
  );
}
