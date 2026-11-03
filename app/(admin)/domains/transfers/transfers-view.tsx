"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Copy, KeyRound } from "lucide-react";
import { Can, useAuth } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import {
  Alert,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Pagination,
  ResponsiveTable,
  SearchInput,
  Skeleton,
  StatusPill,
  Tabs,
  buttonVariants,
  type StatusTone,
  type TableColumn,
} from "@/components/ui";
import {
  DOMAIN_TRANSFER_LABELS,
  getAuthCode,
  useCancelTransfer,
  useCompleteTransfer,
  useDomainTransfers,
  useFailTransfer,
  useSubmitTransfer,
  type DomainTransfer,
  type DomainTransferFilter,
  type DomainTransferStatus,
} from "@/lib/api/domain-transfers";
import { toApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { formatBDT, formatCount, formatShortDate } from "@/lib/format";
import { toast } from "@/lib/toast";

const LIST_ID = "domain-transfers-list";

const TABS: { value: DomainTransferFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "submitted", label: "Sent" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
];

const TONES: Record<DomainTransferStatus, StatusTone> = { pending: "warning", submitted: "info", completed: "success", failed: "danger", cancelled: "neutral" };
const INVOICE_TONES: Record<string, StatusTone> = { paid: "success", unpaid: "warning", overdue: "danger", cancelled: "neutral", refunded: "neutral", draft: "neutral" };

type Action = { type: "code" | "complete" | "fail" | "cancel"; transfer: DomainTransfer };

export function TransfersView() {
  const [status, setStatus] = useState<DomainTransferFilter>("all");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const { data, isPending, isError, isPlaceholderData, refetch, isRefetching } = useDomainTransfers({ page, status, search });
  const submit = useSubmitTransfer();

  useEffect(() => {
    if (draft.trim() === search.trim()) return;
    const timer = window.setTimeout(() => {
      setSearch(draft);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  function markSent(t: DomainTransfer) {
    submit.mutate(t.id, {
      onSuccess: () => toast({ title: `${t.domain} marked as sent`, tone: "success" }),
      onError: (error) => toast({ title: "Could not mark it as sent", description: toApiError(error).message, tone: "danger" }),
    });
  }

  const columns: TableColumn<DomainTransfer>[] = [
    {
      id: "domain",
      header: "Domain",
      headerClassName: "min-w-[200px]",
      cell: (t) => (
        <div className="flex min-w-0 flex-col">
          <span className="max-w-[260px] truncate font-bold text-text">{t.domain}</span>
          <span className="text-xs text-text-muted">Asked {formatShortDate(t.createdAt)}</span>
        </div>
      ),
    },
    {
      id: "client",
      header: "Client",
      cellClassName: "max-w-[220px] text-text-secondary",
      cell: (t) => (
        <div className="flex min-w-0 flex-col">
          <Link href={`/clients/${t.client.accountId}`} className="truncate hover:text-primary">
            {t.client.accountName ?? "-"}
          </Link>
          {t.client.requestedBy ? <span className="truncate text-xs text-text-muted">{t.client.requestedBy.email}</span> : null}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cellClassName: "whitespace-nowrap",
      cell: (t) => (
        <div className="flex flex-col items-start gap-1">
          <StatusPill tone={TONES[t.status]}>{DOMAIN_TRANSFER_LABELS[t.status]}</StatusPill>
          {t.status === "failed" && t.failureReason ? <span className="max-w-[200px] truncate text-xs text-danger">{t.failureReason}</span> : null}
        </div>
      ),
    },
    {
      id: "invoice",
      header: "Invoice",
      cellClassName: "whitespace-nowrap",
      cell: (t) =>
        t.invoice ? (
          <div className="flex flex-col items-start gap-1">
            <span className="text-xs text-text-secondary">
              {t.invoice.number} · {formatBDT(t.invoice.total / 100)}
            </span>
            <StatusPill tone={INVOICE_TONES[t.invoice.status] ?? "neutral"}>{t.invoice.status}</StatusPill>
          </div>
        ) : (
          "-"
        ),
    },
    {
      id: "actions",
      header: "Actions",
      srOnlyHeader: true,
      cell: (t) => <Actions transfer={t} onAction={(type) => setAction({ type, transfer: t })} onMarkSent={() => markSent(t)} sending={submit.isPending && submit.variables === t.id} />,
    },
  ];

  const first = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        eyebrow="Business"
        title="Domain transfers"
        description="Domains clients bring from another registrar. When the invoice is paid, send the transfer at the registrar, mark it sent, and complete it when the domain arrives."
        actions={
          <Link href="/domains" className={buttonVariants({ variant: "secondary" })}>
            <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
            All domains
          </Link>
        }
      />

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-5">
          <Tabs
            aria-label="Transfer status"
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={TABS.map((t) => ({ ...t, count: data ? formatCount(data.counts[t.value]) : undefined, panelId: LIST_ID }))}
          />
          <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 md:w-[300px]">
            <SearchInput label="Search transfers" placeholder="Domain or client" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="search" />
          </form>
        </div>

        {isError && !data ? (
          <div className="p-4 md:p-5">
            <Alert tone="danger" role="alert" title="Transfers couldn't be loaded">
              <div className="flex flex-col items-start gap-3">
                <span>Check your connection and try again.</span>
                <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading transfers" className="flex flex-col">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex h-[60px] items-center gap-6 border-t border-divider px-5 first:border-t-0">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-6 w-20 rounded-pill" />
              </div>
            ))}
          </div>
        ) : (
          <ResponsiveTable
            id={LIST_ID}
            caption="Domain transfers"
            columns={columns}
            rows={data.items}
            getRowKey={(t) => t.id}
            minWidth={900}
            compact
            className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
            renderMobileRow={(t) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-bold break-all text-text">{t.domain}</span>
                  <StatusPill tone={TONES[t.status]}>{DOMAIN_TRANSFER_LABELS[t.status]}</StatusPill>
                </div>
                <p className="text-xs text-text-muted">
                  {t.client.accountName} · {t.invoice ? `${t.invoice.number} ${t.invoice.status}` : "no invoice"}
                </p>
                <Actions transfer={t} onAction={(type) => setAction({ type, transfer: t })} onMarkSent={() => markSent(t)} sending={submit.isPending && submit.variables === t.id} />
              </div>
            )}
            empty={<EmptyState title="No transfers here" text={search || status !== "all" ? "Try another status, or clear the search." : "When a client asks to transfer a domain in, it appears here."} />}
            footer={
              data.total > 0 ? (
                <>
                  <span aria-live="polite" className="text-[13px] text-text-muted">
                    Showing {formatCount(first)}-{formatCount(last)} of {formatCount(data.total)} {data.total === 1 ? "transfer" : "transfers"}
                  </span>
                  <Pagination page={data.page} pageCount={data.pageCount} onPageChange={setPage} />
                </>
              ) : undefined
            }
          />
        )}
      </Card>

      {action?.type === "code" ? <CodeDialog transfer={action.transfer} onClose={() => setAction(null)} /> : null}
      {action?.type === "complete" ? <CompleteDialog transfer={action.transfer} onClose={() => setAction(null)} /> : null}
      {action?.type === "fail" ? <FailDialog transfer={action.transfer} onClose={() => setAction(null)} /> : null}
      {action?.type === "cancel" ? <CancelDialog transfer={action.transfer} onClose={() => setAction(null)} /> : null}
    </div>
  );
}

function Actions({ transfer: t, onAction, onMarkSent, sending }: { transfer: DomainTransfer; onAction: (type: Action["type"]) => void; onMarkSent: () => void; sending: boolean }) {
  const { can } = useAuth();
  const canDns = can("domains.dns");
  const open = t.status === "pending" || t.status === "submitted";
  if (!open) return null;

  const paid = t.invoice?.status === "paid";

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {canDns && t.hasAuthCode ? (
        <Button size="sm" variant="secondary" leadingIcon={<KeyRound aria-hidden="true" className="size-4" />} onClick={() => onAction("code")}>
          Code
        </Button>
      ) : null}
      <Can permission="domains.edit">
        {t.status === "pending" ? (
          <Button size="sm" loading={sending} disabled={!paid} title={paid ? undefined : "Mark the invoice as paid first"} onClick={onMarkSent}>
            Mark as sent
          </Button>
        ) : (
          <Button size="sm" onClick={() => onAction("complete")}>
            Complete
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => onAction("fail")}>
          Failed
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onAction("cancel")}>
          Cancel
        </Button>
      </Can>
    </div>
  );
}

/** The transfer code, fetched only when staff open this (the API logs every look). */
function CodeDialog({ transfer, onClose }: { transfer: DomainTransfer; onClose: () => void }) {
  const code = useQuery({ queryKey: ["domain-transfer-code", transfer.id], queryFn: () => getAuthCode(transfer.id), gcTime: 0, staleTime: 0 });
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!code.data) return;
    await navigator.clipboard.writeText(code.data);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Transfer code for ${transfer.domain}`}
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        {code.isPending ? <Skeleton className="h-11 w-full" /> : null}
        {code.isError ? (
          <Alert tone="danger" role="alert">
            {toApiError(code.error).message}
          </Alert>
        ) : null}
        {code.data === null ? <p className="text-[15px] text-text-secondary">There is no code any more: the transfer has ended.</p> : null}
        {code.data ? (
          <>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-md border border-border bg-surface-muted px-3 py-2.5 font-mono text-sm break-all select-all">{code.data}</code>
              <Button iconOnly variant="secondary" aria-label="Copy the code" onClick={copy}>
                <Copy aria-hidden="true" className="size-4" />
              </Button>
            </div>
            <p className="text-xs text-text-muted">{copied ? "Copied." : "Paste it at the registrar when you start the transfer. Every look at this code is logged."}</p>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

function CompleteDialog({ transfer, onClose }: { transfer: DomainTransfer; onClose: () => void }) {
  const complete = useCompleteTransfer();
  const [expiresOn, setExpiresOn] = useState("");

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Complete the transfer of ${transfer.domain}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Not yet
          </Button>
          <Button
            loading={complete.isPending}
            onClick={() =>
              complete.mutate(
                { id: transfer.id, expiresOn: expiresOn || null },
                {
                  onSuccess: () => {
                    toast({ title: `${transfer.domain} is now in the client's domains`, tone: "success" });
                    onClose();
                  },
                },
              )
            }
          >
            Complete transfer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {complete.error ? (
          <Alert tone="danger" role="alert">
            {toApiError(complete.error).message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">The domain arrived at the registrar. It is added to the client&apos;s domains and the transfer code is deleted.</p>
        <Input label="Expires on" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} hint="Optional. Copy it from the registrar. Left empty it is a year from today." />
      </div>
    </Dialog>
  );
}

function FailDialog({ transfer, onClose }: { transfer: DomainTransfer; onClose: () => void }) {
  const fail = useFailTransfer();
  const [reason, setReason] = useState("");
  const error = fail.error ? toApiError(fail.error) : null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${transfer.domain} did not transfer`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button
            variant="danger-outline"
            loading={fail.isPending}
            onClick={() =>
              fail.mutate(
                { id: transfer.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast({ title: "Marked as failed", tone: "success" });
                    onClose();
                  },
                },
              )
            }
          >
            Mark as failed
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && !error.fieldErrors?.reason ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <Input label="Reason" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} error={error?.fieldErrors?.reason?.[0]} placeholder="For example: the transfer code is wrong" hint="The client sees this. If they already paid, refund the invoice yourself." />
      </div>
    </Dialog>
  );
}

function CancelDialog({ transfer, onClose }: { transfer: DomainTransfer; onClose: () => void }) {
  const cancel = useCancelTransfer();
  const [reason, setReason] = useState("");

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Cancel the transfer of ${transfer.domain}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button
            variant="danger-outline"
            loading={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { id: transfer.id, reason: reason.trim() || null },
                {
                  onSuccess: () => {
                    toast({ title: "Transfer cancelled", tone: "success" });
                    onClose();
                  },
                },
              )
            }
          >
            Cancel transfer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {cancel.error ? (
          <Alert tone="danger" role="alert">
            {toApiError(cancel.error).message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">A waiting order and its unpaid invoice are cancelled too. A paid invoice stays: refund it yourself.</p>
        <Input label="Reason" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
      </div>
    </Dialog>
  );
}
