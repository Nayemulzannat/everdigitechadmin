"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Can } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, EmptyState, Pagination, ResponsiveTable, SearchInput, Skeleton, Tabs, buttonVariants, type TableColumn } from "@/components/ui";
import { useInvoices, type Invoice, type InvoiceAction, type InvoiceFilter } from "@/lib/api/invoices";
import { cn } from "@/lib/cn";
import { formatBDT, formatCount, formatShortDate } from "@/lib/format";
import { InvoiceActionButtons, InvoiceActionDialog, InvoiceStatusPill } from "./_components/invoice-actions";

const LIST_ID = "invoices-list";

const TABS: { value: InvoiceFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "draft", label: "Drafts" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
];

export function InvoicesView() {
  const [status, setStatus] = useState<InvoiceFilter>("all");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<{ invoice: Invoice; action: InvoiceAction } | null>(null);
  const { data, isPending, isError, isPlaceholderData, refetch, isRefetching } = useInvoices({ page, status, search });

  // Search after a short pause in typing, back on page 1.
  useEffect(() => {
    if (draft.trim() === search.trim()) return;
    const timer = window.setTimeout(() => {
      setSearch(draft);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  const columns: TableColumn<Invoice>[] = [
    {
      id: "number",
      header: "Invoice",
      headerClassName: "min-w-[160px]",
      cell: (i) => (
        <div className="flex flex-col">
          <Link href={`/invoices/${i.id}`} className="font-bold text-text hover:text-primary">
            {i.number}
          </Link>
          <span className="text-xs text-text-muted">Issued {formatShortDate(i.issuedOn)}</span>
        </div>
      ),
    },
    {
      id: "client",
      header: "Client",
      cellClassName: "max-w-[240px] text-text-secondary",
      cell: (i) => (
        <Link href={`/clients/${i.client.accountId}`} className="block truncate hover:text-primary">
          {i.client.accountName ?? "-"}
        </Link>
      ),
    },
    {
      id: "due",
      header: "Due",
      cellClassName: "whitespace-nowrap text-text-secondary",
      cell: (i) => <span className={cn(i.status === "overdue" && "font-bold text-danger")}>{formatShortDate(i.dueOn)}</span>,
    },
    {
      id: "total",
      header: "Total",
      headerClassName: "text-right",
      cellClassName: "text-right font-bold whitespace-nowrap tabular-nums",
      cell: (i) => formatBDT(i.total / 100),
    },
    {
      id: "status",
      header: "Status",
      cellClassName: "whitespace-nowrap",
      cell: (i) => <InvoiceStatusPill status={i.status} />,
    },
    {
      id: "actions",
      header: "Actions",
      srOnlyHeader: true,
      cell: (i) => <InvoiceActionButtons invoice={i} onAction={(a) => setAction({ invoice: i, action: a })} />,
    },
  ];

  const first = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Invoices"
        actions={
          <Can permission="invoices.create">
            <Link href="/invoices/new" className={buttonVariants()}>
              <Plus aria-hidden="true" className="mr-2 size-4" />
              New invoice
            </Link>
          </Can>
        }
      />

      {data ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Waiting for payment</p>
            <p className={cn("text-2xl font-extrabold tabular-nums", data.balanceDue > 0 && "text-danger")}>{formatBDT(data.balanceDue / 100)}</p>
            <p className="text-xs text-text-muted">Unpaid and overdue</p>
          </Card>
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Overdue</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCount(data.counts.overdue)}</p>
            <p className="text-xs text-text-muted">Past the due date</p>
          </Card>
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Unpaid</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCount(data.counts.unpaid)}</p>
            <p className="text-xs text-text-muted">Not due yet</p>
          </Card>
          <Card padding="md" className="gap-1 md:gap-1">
            <p className="text-[13px] font-bold text-text-muted">Paid</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCount(data.counts.paid)}</p>
            <p className="text-xs text-text-muted">All time</p>
          </Card>
        </div>
      ) : null}

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-5">
          <Tabs
            aria-label="Invoice status"
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={TABS.map((t) => ({ ...t, count: data ? formatCount(data.counts[t.value]) : undefined, panelId: LIST_ID }))}
          />
          <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 md:w-[300px]">
            <SearchInput label="Search invoices" placeholder="Invoice number or client" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="search" />
          </form>
        </div>

        {isError && !data ? (
          <div className="p-4 md:p-5">
            <Alert tone="danger" role="alert" title="Invoices couldn't be loaded">
              <div className="flex flex-col items-start gap-3">
                <span>Check your connection and try again.</span>
                <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading invoices" className="flex flex-col">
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
            caption="Invoices"
            columns={columns}
            rows={data.items}
            getRowKey={(i) => i.id}
            minWidth={860}
            compact
            className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
            renderMobileRow={(i) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/invoices/${i.id}`} className="font-bold text-text hover:text-primary">
                    {i.number}
                  </Link>
                  <InvoiceStatusPill status={i.status} />
                </div>
                <p className="text-xs text-text-muted">
                  {i.client.accountName ?? "-"} · {formatBDT(i.total / 100)} · due {formatShortDate(i.dueOn)}
                </p>
                <InvoiceActionButtons invoice={i} onAction={(a) => setAction({ invoice: i, action: a })} />
              </div>
            )}
            empty={<EmptyState title="No invoices here" text={search || status !== "all" ? "Try another status, or clear the search." : "Invoices appear here when clients order, or when you write one."} />}
            footer={
              data.total > 0 ? (
                <>
                  <span aria-live="polite" className="text-[13px] text-text-muted">
                    Showing {formatCount(first)}-{formatCount(last)} of {formatCount(data.total)} {data.total === 1 ? "invoice" : "invoices"}
                  </span>
                  <Pagination page={data.page} pageCount={data.pageCount} onPageChange={setPage} />
                </>
              ) : undefined
            }
          />
        )}
      </Card>

      {action ? <InvoiceActionDialog invoice={action.invoice} action={action.action} onClose={() => setAction(null)} /> : null}
    </div>
  );
}
