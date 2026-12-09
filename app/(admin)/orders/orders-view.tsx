"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, EmptyState, Pagination, ResponsiveTable, SearchInput, Skeleton, StatusPill, Tabs, type TableColumn } from "@/components/ui";
import { useOrders, type Order, type OrderDecision, type OrderFilter } from "@/lib/api/orders";
import { cn } from "@/lib/cn";
import { formatBDT, formatCount, formatShortDate } from "@/lib/format";
import { INVOICE_TONES, OrderDecisionButtons, OrderDecisionDialog, OrderStatusPill } from "./_components/order-decision";

const LIST_ID = "orders-list";

const TABS: { value: OrderFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "cancelled", label: "Cancelled" },
  { value: "fraud", label: "Fraud" },
];

export function OrdersView() {
  const [status, setStatus] = useState<OrderFilter>("all");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState<{ order: Order; decision: OrderDecision } | null>(null);
  const { data, isPending, isError, isPlaceholderData, refetch, isRefetching } = useOrders({ page, status, search });

  // Search after a short pause in typing, back on page 1.
  useEffect(() => {
    if (draft.trim() === search.trim()) return;
    const timer = window.setTimeout(() => {
      setSearch(draft);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  const columns: TableColumn<Order>[] = [
    {
      id: "number",
      header: "Order",
      headerClassName: "min-w-[160px]",
      cell: (o) => (
        <div className="flex flex-col">
          <Link href={`/orders/${o.id}`} className="font-bold text-text hover:text-primary">
            {o.number}
          </Link>
          <span className="text-xs text-text-muted">{formatShortDate(o.createdAt.slice(0, 10))}</span>
        </div>
      ),
    },
    {
      id: "client",
      header: "Client",
      cellClassName: "max-w-[240px] text-text-secondary",
      cell: (o) => (
        <div className="flex min-w-0 flex-col">
          <Link href={`/clients/${o.client.accountId}`} className="truncate hover:text-primary">
            {o.client.accountName ?? "-"}
          </Link>
          {o.client.placedBy ? <span className="truncate text-xs text-text-muted">{o.client.placedBy.email}</span> : null}
        </div>
      ),
    },
    {
      id: "total",
      header: "Total",
      headerClassName: "text-right",
      cellClassName: "text-right font-bold whitespace-nowrap tabular-nums",
      cell: (o) => formatBDT(o.total / 100),
    },
    {
      id: "status",
      header: "Status",
      cellClassName: "whitespace-nowrap",
      cell: (o) => <OrderStatusPill status={o.status} />,
    },
    {
      id: "invoice",
      header: "Invoice",
      cellClassName: "whitespace-nowrap",
      cell: (o) =>
        o.invoice ? (
          <Link href={`/invoices/${o.invoice.id}`} className="flex flex-col items-start gap-1 no-underline">
            <span className="text-xs text-text-secondary hover:text-primary">{o.invoice.number}</span>
            <StatusPill tone={INVOICE_TONES[o.invoice.status] ?? "neutral"}>{o.invoice.status}</StatusPill>
          </Link>
        ) : (
          "-"
        ),
    },
    {
      id: "actions",
      header: "Actions",
      srOnlyHeader: true,
      cell: (o) => <OrderDecisionButtons order={o} onDecide={(d) => setDecision({ order: o, decision: d })} />,
    },
  ];

  const first = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader title="Orders" />

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-5">
          <Tabs
            aria-label="Order status"
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={TABS.map((t) => ({ ...t, count: data ? formatCount(data.counts[t.value]) : undefined, panelId: LIST_ID }))}
          />
          <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 md:w-[300px]">
            <SearchInput label="Search orders" placeholder="Order number or client" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="search" />
          </form>
        </div>

        {isError && !data ? (
          <div className="p-4 md:p-5">
            <Alert tone="danger" role="alert" title="Orders couldn't be loaded">
              <div className="flex flex-col items-start gap-3">
                <span>Check your connection and try again.</span>
                <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading orders" className="flex flex-col">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex h-[60px] items-center gap-6 border-t border-divider px-5 first:border-t-0">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-20 rounded-pill" />
              </div>
            ))}
          </div>
        ) : (
          <ResponsiveTable
            id={LIST_ID}
            caption="Orders"
            columns={columns}
            rows={data.items}
            getRowKey={(o) => o.id}
            minWidth={880}
            compact
            className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
            renderMobileRow={(o) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/orders/${o.id}`} className="font-bold text-text hover:text-primary">
                    {o.number}
                  </Link>
                  <OrderStatusPill status={o.status} />
                </div>
                <p className="text-xs text-text-muted">
                  {o.client.accountName ?? "-"} · {formatBDT(o.total / 100)} · {formatShortDate(o.createdAt.slice(0, 10))}
                </p>
                <OrderDecisionButtons order={o} onDecide={(d) => setDecision({ order: o, decision: d })} />
              </div>
            )}
            empty={<EmptyState title="No orders here" text={search || status !== "all" ? "Try another status, or clear the search." : "When a client orders a plan, it appears here."} />}
            footer={
              data.total > 0 ? (
                <>
                  <span aria-live="polite" className="text-[13px] text-text-muted">
                    Showing {formatCount(first)}-{formatCount(last)} of {formatCount(data.total)} {data.total === 1 ? "order" : "orders"}
                  </span>
                  <Pagination page={data.page} pageCount={data.pageCount} onPageChange={setPage} />
                </>
              ) : undefined
            }
          />
        )}
      </Card>

      {decision ? <OrderDecisionDialog order={decision.order} decision={decision.decision} onClose={() => setDecision(null)} /> : null}
    </div>
  );
}
