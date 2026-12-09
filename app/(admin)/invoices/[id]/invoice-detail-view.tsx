"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Skeleton } from "@/components/ui";
import { useInvoice, type InvoiceAction } from "@/lib/api/invoices";
import { toApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { formatBDT, formatShortDate } from "@/lib/format";
import { InvoiceActionButtons, InvoiceActionDialog, InvoiceStatusPill } from "../_components/invoice-actions";
import { PaymentStatusPill } from "../../payments/_components/payment-decision";

const money = (paisa: number) => formatBDT(paisa / 100);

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
    <Link href="/invoices" className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-text-muted no-underline hover:text-primary">
      <ArrowLeft aria-hidden="true" className="size-4" />
      Invoices
    </Link>
  );
}

export function InvoiceDetailView({ id }: { id: string }) {
  const { data: invoice, isPending, isError, error, refetch, isRefetching } = useInvoice(id);
  const [action, setAction] = useState<InvoiceAction | null>(null);

  if (isError) {
    const apiError = toApiError(error);
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <Alert tone="danger" role="alert" title={apiError.status === 404 ? "This invoice does not exist" : "The invoice couldn't be loaded"}>
          <div className="flex flex-col items-start gap-3">
            <span>{apiError.status === 404 ? "Check the invoice number." : apiError.message}</span>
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
      <div role="status" aria-label="Loading invoice" className="flex flex-col gap-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const lines = invoice.items ?? [];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink />

      <PageHeader
        eyebrow={invoice.status === "draft" ? "Draft invoice" : "Invoice"}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {invoice.number}
            <InvoiceStatusPill status={invoice.status} />
          </span>
        }
        description={`Issued ${formatShortDate(invoice.issuedOn)}, due ${formatShortDate(invoice.dueOn)}`}
        actions={<InvoiceActionButtons invoice={invoice} size="md" onAction={setAction} />}
      />

      {invoice.status === "draft" ? (
        <Alert tone="info" title="The client can't see this draft yet">
          Issue it when it is ready. It then becomes unpaid and dated today.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        {/* Lines and totals */}
        <Card padding="none" className="xl:col-span-2">
          <div className="border-b border-border px-4 py-4 md:px-5">
            <h2 className="text-base font-extrabold">Lines</h2>
          </div>
          <ul className="flex flex-col">
            {lines.map((line) => (
              <li key={line.id} className="flex flex-col gap-1 border-t border-divider px-4 py-4 first:border-t-0 sm:flex-row sm:items-start sm:justify-between md:px-5">
                <p className="min-w-0 font-semibold text-text">{line.description}</p>
                <div className="shrink-0 text-left text-sm tabular-nums sm:text-right">
                  <p className="font-bold">{money(line.total)}</p>
                  <p className="text-xs text-text-muted">
                    {money(line.amount)} + {money(line.tax)} {invoice.taxLabel}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1.5 border-t border-border bg-surface-muted px-4 py-4 text-sm tabular-nums md:px-5">
            <div className="flex justify-between">
              <dt className="text-text-muted">Subtotal</dt>
              <dd>{money(invoice.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">
                {invoice.taxLabel} ({invoice.taxRate}%)
              </dt>
              <dd>{money(invoice.tax)}</dd>
            </div>
            <div className="flex justify-between text-base font-extrabold">
              <dt>Total</dt>
              <dd className={cn(invoice.status === "overdue" && "text-danger")}>{money(invoice.total)}</dd>
            </div>
            {invoice.amountPaid > 0 && invoice.balance > 0 ? (
              <>
                <div className="flex justify-between">
                  <dt className="text-text-muted">Paid so far</dt>
                  <dd>{money(invoice.amountPaid)}</dd>
                </div>
                <div className="flex justify-between font-bold">
                  <dt>Still due</dt>
                  <dd className="text-danger">{money(invoice.balance)}</dd>
                </div>
              </>
            ) : null}
          </dl>
        </Card>

        <div className="flex flex-col gap-4 md:gap-6">
          <Card padding="md">
            <h2 className="text-base font-extrabold">Details</h2>
            <dl className="flex flex-col gap-2">
              <Row label="Client">
                <Link href={`/clients/${invoice.client.accountId}`} className="hover:text-primary">
                  {invoice.client.accountName ?? "-"}
                </Link>
              </Row>
              <Row label="From">{invoice.orderNumber ? `Order ${invoice.orderNumber}` : invoice.createdBy ? `Written by ${invoice.createdBy}` : "Staff"}</Row>
              <Row label="Issued">{formatShortDate(invoice.issuedOn)}</Row>
              <Row label="Due">
                <span className={cn(invoice.status === "overdue" && "text-danger")}>{formatShortDate(invoice.dueOn)}</span>
              </Row>
            </dl>
          </Card>

          {invoice.paidAt ? (
            <Card padding="md">
              <h2 className="text-base font-extrabold">Payment</h2>
              <dl className="flex flex-col gap-2">
                <Row label="Paid on">{formatShortDate(invoice.paidAt.slice(0, 10))}</Row>
                {invoice.paidNote ? <Row label="How">{invoice.paidNote}</Row> : null}
              </dl>
            </Card>
          ) : null}

          {invoice.payments && invoice.payments.length > 0 ? (
            <Card padding="none">
              <div className="border-b border-border px-4 py-4 md:px-5">
                <h2 className="text-base font-extrabold">Payments sent by the client</h2>
              </div>
              <ul className="flex flex-col">
                {invoice.payments.map((p) => (
                  <li key={p.id} className="flex flex-col gap-1 border-t border-divider px-4 py-3 first:border-t-0 md:px-5">
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`/payments/${p.id}`} className="font-bold text-text hover:text-primary">
                        {p.number}
                      </Link>
                      <PaymentStatusPill status={p.status} />
                    </div>
                    <p className="text-xs text-text-muted">
                      {p.methodLabel} · {money(p.approvedAmount ?? p.amount)} · <span className="font-mono">{p.transactionId}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {invoice.notes ? (
            <Card padding="md">
              <h2 className="text-base font-extrabold">Notes</h2>
              <p className="text-sm whitespace-pre-line text-text-secondary">{invoice.notes}</p>
            </Card>
          ) : null}
        </div>
      </div>

      {action ? <InvoiceActionDialog invoice={invoice} action={action} onClose={() => setAction(null)} /> : null}
    </div>
  );
}
