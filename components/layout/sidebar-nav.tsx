"use client";

import { useId, type FocusEvent, type PointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useTicketAlerts } from "@/components/providers/ticket-alerts-provider";
import { usePendingOrdersCount } from "@/lib/api/orders";
import { usePendingPaymentsCount } from "@/lib/api/payments";
import { useServicesTodoCount } from "@/lib/api/services";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { NAV_GROUPS, isNavItemActive } from "@/lib/navigation";

export interface SidebarNavProps {
  /** Icon-rail mode: icons only, labels for screen readers and as tooltips. */
  collapsed?: boolean;
  /** Called when a link is chosen (the mobile drawer closes on it). */
  onNavigate?: () => void;
  /** Rail tooltips: an item was hovered/focused (`target` set) or left (`target` null). */
  onItemHint?: (label: string, target: HTMLElement | null) => void;
  className?: string;
}

export function SidebarNav({ collapsed = false, onNavigate, onItemHint, className }: SidebarNavProps) {
  const pathname = usePathname();
  const idPrefix = useId();
  const { can } = useAuth();
  const { waiting } = useTicketAlerts();
  const { data: pendingOrders } = usePendingOrdersCount(can("orders.view"));
  const { data: pendingPayments } = usePendingPaymentsCount(can("payments.view"));
  const { data: servicesTodo } = useServicesTodoCount(can("services.view"));

  // Only the pages this staff member may open; groups left empty disappear.
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(i.permission)) })).filter(
    (g) => g.items.length > 0,
  );

  const show = (label: string) => (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) =>
    onItemHint?.(label, event.currentTarget);
  const hide = (label: string) => () => onItemHint?.(label, null);

  return (
    <nav aria-label="Admin" className={cn("flex flex-col gap-[18px]", className)}>
      {groups.map((group, groupIndex) => {
        const labelId = `${idPrefix}-group-${groupIndex}`;
        return (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p
              id={labelId}
              className={cn(
                "px-3 pb-1.5 text-[11px] font-bold tracking-[0.12em] text-text-subtle uppercase",
                collapsed && "sr-only",
              )}
            >
              {group.label}
            </p>
            {collapsed && groupIndex > 0 ? (
              <span aria-hidden="true" className="mx-2 mb-1.5 block h-px bg-divider" />
            ) : null}
            <ul aria-labelledby={labelId} className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isNavItemActive(item.href, pathname);
                const Icon = item.icon;
                // Live counts: tickets waiting for support, orders and payments waiting for a decision, services with a panel step to do. Other items keep their static number.
                const badge =
                  item.href === "/tickets" ? waiting : item.href === "/orders" ? pendingOrders : item.href === "/payments" ? pendingPayments : item.href === "/hosting" ? servicesTodo : item.badge;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      onPointerEnter={show(item.label)}
                      onPointerLeave={hide(item.label)}
                      onFocus={show(item.label)}
                      onBlur={hide(item.label)}
                      className={cn(
                        "relative flex min-h-11 items-center gap-3 rounded-nav px-3 text-sm font-semibold no-underline transition-colors",
                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                        active
                          ? "bg-primary-soft text-primary hover:text-primary"
                          : "text-text-secondary hover:bg-primary-hover-soft hover:text-primary",
                        collapsed && "justify-center gap-0 px-0",
                      )}
                    >
                      <Icon aria-hidden="true" strokeWidth={1.8} className="size-[18px] shrink-0" />
                      <span className={cn("min-w-0 truncate", collapsed && "sr-only")}>{item.label}</span>
                      {badge ? (
                        <Badge
                          count={badge}
                          className={cn(
                            "ml-auto",
                            collapsed && "absolute top-0.5 right-0.5 ml-0 min-w-0 px-1.5 py-0 text-[10px]",
                          )}
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
