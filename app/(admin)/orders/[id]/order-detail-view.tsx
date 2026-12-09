"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Skeleton, StatusPill } from "@/components/ui";
import { useOrder, type OrderDecision } from "@/lib/api/orders";
import { toApiError } from "@/lib/api/errors";
import { formatBDT, formatShortDate } from "@/lib/format";
import { INVOICE_TONES, OrderDecisionButtons, OrderDecisionDialog, OrderStatusPill } from "../_components/order-decision";

const money = (paisa: number) => formatBDT(paisa / 100);
const day = (iso: string) => formatShortDate(iso.slice(0, 10));

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-32 shrink-0 text-[13px] text-text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold break-words">{children}</dd>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/orders" className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-text-muted no-underline hover:text-primary">
      <ArrowLeft aria-hidden="true" className="size-4" />
      Orders
    </Link>
  );
}

export function OrderDetailView({ id }: { id: string }) {
  const { data: order, isPending, isError, error, refetch, isRefetching } = useOrder(id);
  const [decision, setDecision] = useState<OrderDecision | null>(null);

  if (isError) {
    const apiError = toApiError(error);
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <Alert tone="danger" role="alert" title={apiError.status === 404 ? "This order does not exist" : "The order couldn't be loaded"}>
          <div className="flex flex-col items-start gap-3">
            <span>{apiError.status === 404 ? "Check the order number." : apiError.message}</span>
            {apiError.status !== 404 ? (
              <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                Try again
              </Button>
            ) : null}
          </div>
        </Alert>
      </div>
    );
  }

  if (isPending) {
    return (
      <div role="status" aria-label="Loading order" className="flex flex-col gap-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const items = order.items ?? [];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink />

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {order.number}
            <OrderStatusPill status={order.status} />
          </span>
        }
        description={`Placed on ${day(order.createdAt)}${order.client.accountName ? ` by ${order.client.accountName}` : ""}`}
        actions={<OrderDecisionButtons order={order} size="md" onDecide={setDecision} />}
      />

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        {/* Lines and totals */}
        <Card padding="none" className="xl:col-span-2">
          <div className="border-b border-border px-4 py-4 md:px-5">
            <h2 className="text-base font-extrabold">Items</h2>
          </div>
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 border-t border-divider px-4 py-4 first:border-t-0 sm:flex-row sm:items-start sm:justify-between md:px-5">
                <div className="min-w-0">
                  <p className="font-bold text-text">{item.type === "domain_transfer" ? `Domain transfer: ${item.domain}` : item.productName}</p>
                  <p className="text-xs text-text-muted">
                    {item.groupName} · {item.cycleLabel}
                    {item.type !== "domain_transfer" && item.domain ? ` · ${item.domain}` : ""}
                  </p>
                  {item.setupFee > 0 ? <p className="text-xs text-text-muted">Includes set-up fee {money(item.setupFee)}</p> : null}
                </div>
                <div className="text-left text-sm tabular-nums sm:text-right">
                  <p className="font-bold">{money(item.total)}</p>
                  <p className="text-xs text-text-muted">
                    {money(item.price + item.setupFee)} + {money(item.tax)} {order.taxLabel}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1.5 border-t border-border bg-surface-muted px-4 py-4 text-sm tabular-nums md:px-5">
            <div className="flex justify-between">
              <dt className="text-text-muted">Subtotal</dt>
              <dd>{money(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">
                {order.taxLabel} ({order.taxRate}%)
              </dt>
              <dd>{money(order.tax)}</dd>
            </div>
            <div className="flex justify-between text-base font-extrabold">
              <dt>Total</dt>
              <dd>{money(order.total)}</dd>
            </div>
          </dl>
        </Card>

        {/* Client, invoice, decision */}
        <div className="flex flex-col gap-4 md:gap-6">
          <Card padding="md">
            <h2 className="text-base font-extrabold">Client</h2>
            <dl className="flex flex-col gap-2">
              <Row label="Account">
                <Link href={`/clients/${order.client.accountId}`} className="hover:text-primary">
                  {order.client.accountName ?? "-"}
                </Link>
              </Row>
              {order.client.placedBy ? (
                <Row label="Placed by">
                  {order.client.placedBy.name}
                  <span className="block text-xs font-normal text-text-muted">{order.client.placedBy.email}</span>
                </Row>
              ) : null}
              {order.notes ? <Row label="Client's note">{order.notes}</Row> : null}
            </dl>
          </Card>

          <Card padding="md">
            <h2 className="text-base font-extrabold">Invoice</h2>
            {order.invoice ? (
              <div className="flex items-center justify-between gap-3">
                <Link href={`/invoices/${order.invoice.id}`} className="font-bold hover:text-primary">
                  {order.invoice.number}
                </Link>
                <StatusPill tone={INVOICE_TONES[order.invoice.status] ?? "neutral"}>{order.invoice.status}</StatusPill>
              </div>
            ) : (
              <p className="text-sm text-text-muted">No invoice.</p>
            )}
          </Card>

          {order.decidedAt ? (
            <Card padding="md">
              <h2 className="text-base font-extrabold">Decision</h2>
              <dl className="flex flex-col gap-2">
                <Row label="Status">
                  <OrderStatusPill status={order.status} />
                </Row>
                <Row label="When">{day(order.decidedAt)}</Row>
                {order.decidedBy ? <Row label="By">{order.decidedBy}</Row> : null}
                {order.decisionReason ? <Row label="Reason">{order.decisionReason}</Row> : null}
              </dl>
            </Card>
          ) : null}
        </div>
      </div>

      {decision ? <OrderDecisionDialog order={order} decision={decision} onClose={() => setDecision(null)} /> : null}
    </div>
  );
}
