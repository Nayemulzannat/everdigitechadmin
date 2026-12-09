"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Can } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, EmptyState, Pagination, ResponsiveTable, SearchInput, Select, Skeleton, Tabs, buttonVariants, type TableColumn } from "@/components/ui";
import { usePayments, type Payment, type PaymentFilter, type PaymentMethod } from "@/lib/api/payments";
import { cn } from "@/lib/cn";
import { formatBDT, formatCount, formatShortDate } from "@/lib/format";
import { PaymentDecisionButtons, PaymentDecisionDialog, PaymentStatusPill, type Decision } from "./_components/payment-decision";

const LIST_ID = "payments-list";

const TABS: { value: PaymentFilter; label: string }[] = [
  { value: "pending", label: "To check" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

const METHODS: { value: PaymentMethod | ""; label: string }[] = [
  { value: "", label: "All methods" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "rocket", label: "Rocket" },
  { value: "bank", label: "Bank transfer" },
];

const taka = (paisa: number) => formatBDT(paisa / 100);

export function PaymentsView() {
  const [status, setStatus] = useState<PaymentFilter>("pending");
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState<{ payment: Payment; decision: Decision } | null>(null);
  const { data, isPending, isError, isPlaceholderData, refetch, isRefetching } = usePayments({ page, status, search, method });

  useEffect(() => {
    if (draft.trim() === search.trim()) return;
    const timer = window.setTimeout(() => {
      setSearch(draft);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  const columns: TableColumn<Payment>[] = [
    {
      id: "number",
      header: "Payment",
      headerClassName: "min-w-[150px]",
      cell: (p) => (
        <div className="flex flex-col">
          <Link href={`/payments/${p.id}`} className="font-bold text-text hover:text-primary">
            {p.number}
          </Link>
          <span className="text-xs text-text-muted">{p.invoice ? `For ${p.invoice.number}` : ""}</span>
        </div>
      ),
    },
    {
      id: "client",
      header: "Client",
      cellClassName: "max-w-[200px] text-text-secondary",
      cell: (p) => (
        <Link href={`/clients/${p.client.accountId}`} className="block truncate hover:text-primary">
          {p.client.accountName ?? "-"}
        </Link>
      ),
    },
    {
      id: "method",
      header: "Method and TrxID",
      cell: (p) => (
        <div className="flex flex-col">
          <span className="font-semibold" title={p.paidTo ?? undefined}>
            {p.method === "bank" && p.paidTo ? p.paidTo.split(",")[0] : p.methodLabel}
          </span>
          <span className="font-mono text-xs text-text-muted">
            {p.transactionId} · {p.sender}
          </span>
        </div>
      ),
    },
    { id: "date", header: "Sent on", cellClassName: "whitespace-nowrap text-text-secondary", cell: (p) => formatShortDate(p.paidOn) },
    {
      id: "amount",
      header: "Amount",
      headerClassName: "text-right",
      cellClassName: "text-right font-bold whitespace-nowrap tabular-nums",
      cell: (p) => taka(p.approvedAmount ?? p.amount),
    },
    { id: "status", header: "Status", cellClassName: "whitespace-nowrap", cell: (p) => <PaymentStatusPill status={p.status} /> },
    {
      id: "actions",
      header: "Actions",
      srOnlyHeader: true,
      cell: (p) => <PaymentDecisionButtons payment={p} onDecide={(d) => setDecision({ payment: p, decision: d })} />,
    },
  ];

  const first = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Payments"
        actions={
          <Can permission="settings.view">
            <Link href="/settings" className={buttonVariants({ variant: "secondary" })}>
              Payment methods
            </Link>
          </Can>
        }
      />

      {data ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">To check</p>
            <p className={cn("text-2xl font-extrabold tabular-nums", data.counts.pending > 0 && "text-warning")}>{formatCount(data.counts.pending)}</p>
            <p className="text-xs text-text-muted">{taka(data.pendingAmount)} waiting</p>
          </Card>
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Approved</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCount(data.counts.approved)}</p>
            <p className="text-xs text-text-muted">All time</p>
          </Card>
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Rejected</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCount(data.counts.rejected)}</p>
            <p className="text-xs text-text-muted">All time</p>
          </Card>
        </div>
      ) : null}

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-5">
          <Tabs
            aria-label="Payment status"
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={TABS.map((t) => ({ ...t, count: data ? formatCount(data.counts[t.value]) : undefined, panelId: LIST_ID }))}
          />
          <div className="flex flex-col gap-3 sm:flex-row md:w-auto">
            <Select
              label="Method"
              hideLabel
              value={method}
              onChange={(e) => {
                setMethod(e.target.value as PaymentMethod | "");
                setPage(1);
              }}
              className="sm:w-[170px]"
            >
              {METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
            <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 sm:w-[280px]">
              <SearchInput label="Search payments" placeholder="TrxID, number, invoice or client" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="search" />
            </form>
          </div>
        </div>

        {isError && !data ? (
          <div className="p-4 md:p-5">
            <Alert tone="danger" role="alert" title="Payments couldn't be loaded">
              <div className="flex flex-col items-start gap-3">
                <span>Check your connection and try again.</span>
                <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading payments" className="flex flex-col">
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
            caption="Payments"
            columns={columns}
            rows={data.items}
            getRowKey={(p) => p.id}
            minWidth={960}
            compact
            className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
            renderMobileRow={(p) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/payments/${p.id}`} className="font-bold text-text hover:text-primary">
                    {p.number}
                  </Link>
                  <PaymentStatusPill status={p.status} />
                </div>
                <p className="text-xs text-text-muted">
                  {p.client.accountName ?? "-"} · {p.methodLabel} · {taka(p.approvedAmount ?? p.amount)}
                </p>
                <p className="font-mono text-xs text-text-muted">
                  {p.transactionId} · {p.sender}
                </p>
                <PaymentDecisionButtons payment={p} onDecide={(d) => setDecision({ payment: p, decision: d })} />
              </div>
            )}
            empty={
              <EmptyState
                title={status === "pending" ? "Nothing to check" : "No payments here"}
                text={status === "pending" ? "New payments from clients appear here, and billing gets an email." : "Try another status or method, or clear the search."}
              />
            }
            footer={
              data.total > 0 ? (
                <>
                  <span aria-live="polite" className="text-[13px] text-text-muted">
                    Showing {formatCount(first)}-{formatCount(last)} of {formatCount(data.total)} {data.total === 1 ? "payment" : "payments"}
                  </span>
                  <Pagination page={data.page} pageCount={data.pageCount} onPageChange={setPage} />
                </>
              ) : undefined
            }
          />
        )}
      </Card>

      {decision ? <PaymentDecisionDialog payment={decision.payment} decision={decision.decision} onClose={() => setDecision(null)} /> : null}
    </div>
  );
}
