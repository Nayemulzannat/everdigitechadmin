"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Can } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, EmptyState, Pagination, ResponsiveTable, SearchInput, Select, Skeleton, Tabs, buttonVariants, type TableColumn } from "@/components/ui";
import { useServers, useServices, type Service, type ServiceFilter } from "@/lib/api/services";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/cn";
import { formatBDT, formatCount, formatShortDate } from "@/lib/format";
import { ServiceStatusPill, TodoPill } from "./_components/service-status";

const LIST_ID = "services-list";

const TABS: { value: ServiceFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "todo", label: "To do" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "cancel_requested", label: "Cancel requested" },
  { value: "cancelled", label: "Cancelled" },
  { value: "terminated", label: "Terminated" },
];

const taka = (paisa: number) => formatBDT(paisa / 100);

function dueText(s: Service) {
  if (!s.nextDueOn) return "-";
  const days = Math.round((new Date(`${s.nextDueOn}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);
  return { date: formatShortDate(s.nextDueOn), late: days < 0 && s.status !== "cancelled" && s.status !== "terminated", soon: days >= 0 && days <= 7 };
}

export function HostingView() {
  const { can } = useAuth();
  const [status, setStatus] = useState<ServiceFilter>("all");
  const [serverId, setServerId] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const { data, isPending, isError, isPlaceholderData, refetch, isRefetching } = useServices({ page, status, search, serverId });
  const servers = useServers(can("servers.view"));

  useEffect(() => {
    if (draft.trim() === search.trim()) return;
    const timer = window.setTimeout(() => {
      setSearch(draft);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  const columns: TableColumn<Service>[] = [
    {
      id: "service",
      header: "Service",
      headerClassName: "min-w-[220px]",
      cell: (s) => (
        <div className="flex flex-col gap-0.5">
          <Link href={`/hosting/${s.id}`} className="font-bold text-text hover:text-primary">
            {s.domain || s.productName}
          </Link>
          <span className="text-xs text-text-muted">
            {s.productName}
            {s.groupName ? ` · ${s.groupName}` : ""} · {s.number}
          </span>
          {s.pendingAction ? <TodoPill action={s.pendingAction} /> : null}
        </div>
      ),
    },
    {
      id: "client",
      header: "Client",
      cellClassName: "max-w-[180px] text-text-secondary",
      cell: (s) => (
        <Link href={`/clients/${s.account.id}`} className="block truncate hover:text-primary">
          {s.account.name ?? "-"}
        </Link>
      ),
    },
    { id: "server", header: "Server", cellClassName: "text-text-secondary whitespace-nowrap", cell: (s) => s.server?.name ?? <span className="text-text-muted">-</span> },
    {
      id: "due",
      header: "Next due",
      cellClassName: "whitespace-nowrap",
      cell: (s) => {
        const due = dueText(s);
        return typeof due === "string" ? <span className="text-text-muted">{due}</span> : <span className={cn(due.late ? "font-bold text-danger" : due.soon ? "font-bold text-warning" : "text-text-secondary")}>{due.date}</span>;
      },
    },
    {
      id: "price",
      header: "Price",
      headerClassName: "text-right",
      cellClassName: "text-right whitespace-nowrap tabular-nums",
      cell: (s) => (
        <span>
          <span className="font-bold">{taka(s.amount)}</span>
          <span className="block text-xs text-text-muted">{s.cycleLabel}</span>
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cellClassName: "whitespace-nowrap",
      cell: (s) => (
        <div className="flex flex-col items-start gap-1">
          <ServiceStatusPill status={s.status} />
          {s.cancelRequest ? <span className="text-[11px] font-bold text-danger">Cancel requested</span> : null}
        </div>
      ),
    },
    {
      id: "open",
      header: "Open",
      srOnlyHeader: true,
      cell: (s) => (
        <Link href={`/hosting/${s.id}`} className={buttonVariants({ variant: s.status === "pending" && s.pendingAction === "create" ? "primary" : "secondary", size: "sm" })}>
          {s.status === "pending" && s.pendingAction === "create" ? "Set up" : "Manage"}
        </Link>
      ),
    },
  ];

  const first = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Hosting services"
        actions={
          <>
            <Can permission="servers.view">
              <Link href="/servers" className={buttonVariants({ variant: "secondary" })}>
                Servers
              </Link>
            </Can>
            <Can permission="settings.view">
              <Link href="/settings#billing-rules" className={buttonVariants({ variant: "secondary" })}>
                Billing rules
              </Link>
            </Can>
          </>
        }
      />

      {data && data.counts.todo > 0 && status !== "todo" ? (
        <Alert tone="warning" title={`${formatCount(data.counts.todo)} ${data.counts.todo === 1 ? "service needs" : "services need"} a step on the panel`}>
          <div className="flex flex-col items-start gap-2">
            <span>The panels are not connected yet, so set up, suspend or remove these by hand, then mark them done.</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setStatus("todo");
                setPage(1);
              }}
            >
              Show them
            </Button>
          </div>
        </Alert>
      ) : null}

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:px-5">
          <Tabs
            aria-label="Service status"
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={TABS.map((t) => ({ ...t, count: data ? formatCount(data.counts[t.value]) : undefined, panelId: LIST_ID }))}
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            {servers.data && servers.data.length > 0 ? (
              <Select
                label="Server"
                hideLabel
                value={serverId}
                onChange={(e) => {
                  setServerId(e.target.value);
                  setPage(1);
                }}
                className="sm:w-[200px]"
              >
                <option value="">All servers</option>
                {servers.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            ) : null}
            <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 sm:w-[320px]">
              <SearchInput label="Search services" placeholder="Domain, client, username, IP or SRV number" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="search" />
            </form>
          </div>
        </div>

        {isError && !data ? (
          <div className="p-4 md:p-5">
            <Alert tone="danger" role="alert" title="Services couldn't be loaded">
              <div className="flex flex-col items-start gap-3">
                <span>Check your connection and try again.</span>
                <Button variant="secondary" size="sm" loading={isRefetching} onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading services" className="flex flex-col">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex h-[64px] items-center gap-6 border-t border-divider px-5 first:border-t-0">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-20 rounded-pill" />
              </div>
            ))}
          </div>
        ) : (
          <ResponsiveTable
            id={LIST_ID}
            caption="Hosting services"
            columns={columns}
            rows={data.items}
            getRowKey={(s) => s.id}
            minWidth={980}
            compact
            className={cn("transition-opacity", isPlaceholderData && "opacity-60")}
            renderMobileRow={(s) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/hosting/${s.id}`} className="font-bold text-text hover:text-primary">
                    {s.domain || s.productName}
                  </Link>
                  <ServiceStatusPill status={s.status} />
                </div>
                <p className="text-xs text-text-muted">
                  {s.account.name ?? "-"} · {s.productName} · {taka(s.amount)} {s.cycleLabel.toLowerCase()}
                </p>
                {s.nextDueOn ? <p className="text-xs text-text-muted">Next due {formatShortDate(s.nextDueOn)}</p> : null}
                {s.pendingAction ? <TodoPill action={s.pendingAction} /> : null}
              </div>
            )}
            empty={
              <EmptyState
                title={status === "todo" ? "Nothing to do" : "No services here"}
                text={status === "all" && !search ? "A service appears here when a client orders a plan." : "Try another tab or server, or clear the search."}
              />
            }
            footer={
              data.total > 0 ? (
                <>
                  <span aria-live="polite" className="text-[13px] text-text-muted">
                    Showing {formatCount(first)}-{formatCount(last)} of {formatCount(data.total)} {data.total === 1 ? "service" : "services"}
                  </span>
                  <Pagination page={data.page} pageCount={data.pageCount} onPageChange={setPage} />
                </>
              ) : undefined
            }
          />
        )}
      </Card>
    </div>
  );
}
