"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Can } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert, Button, Card, Dialog, Input, Select, Skeleton } from "@/components/ui";
import { toApiError } from "@/lib/api/errors";
import { ACTION_LABELS, useInvoiceServiceNow, useServers, useService, useServiceAction, useUpdateService, type Service, type ServiceAction } from "@/lib/api/services";
import { formatBDT, formatShortDate } from "@/lib/format";
import { toast } from "@/lib/toast";
import { InvoiceStatusPill } from "../../invoices/_components/invoice-actions";
import { ServiceStatusPill } from "../_components/service-status";

const taka = (paisa: number) => formatBDT(paisa / 100);
const textareaClass = "w-full resize-y rounded-control border border-input-border bg-surface p-3 text-sm outline-none focus:border-primary";

const CYCLES = [
  ["monthly", "Monthly"],
  ["quarterly", "Every 3 months"],
  ["semiannually", "Every 6 months"],
  ["annually", "Yearly"],
  ["biennially", "Every 2 years"],
  ["triennially", "Every 3 years"],
  ["one_time", "One time"],
] as const;

const EVENT_LABELS: Record<string, string> = {
  created: "Ordered",
  paid: "First invoice paid",
  activated: "Activated",
  invoiced: "Renewal invoice made",
  renewed: "Renewal paid",
  suspended: "Suspended",
  unsuspended: "Unsuspended",
  cancel_requested: "Client asked to cancel",
  cancel_withdrawn: "Client kept the service",
  cancelled: "Cancelled",
  terminated: "Terminated",
  action_done: "Panel step done",
  updated: "Details changed",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-36 shrink-0 text-[13px] text-text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold break-words">{children}</dd>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/hosting" className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-text-muted no-underline hover:text-primary">
      <ArrowLeft aria-hidden="true" className="size-4" />
      Hosting services
    </Link>
  );
}

type DialogKind = "activate" | "suspend" | "cancel" | "terminate" | "edit";

function eventText(e: NonNullable<Service["events"]>[number]) {
  const p = e.properties ?? {};
  const bits = [p.reason, p.invoice, p.next_due_on ? `next due ${formatShortDate(String(p.next_due_on))}` : null, p.type === "immediate" ? "now" : p.type === "end_of_period" ? "at the end of the period" : null, Array.isArray(p.fields) ? (p.fields as string[]).join(", ") : null, p.action ? ACTION_LABELS[p.action as keyof typeof ACTION_LABELS] : null]
    .filter(Boolean)
    .map(String);
  return bits.join(" · ");
}

export function ServiceDetailView({ id }: { id: string }) {
  const { data: service, isPending, isError, error, refetch, isRefetching } = useService(id);
  const act = useServiceAction(id);
  const invoiceNow = useInvoiceServiceNow(id);
  const [dialog, setDialog] = useState<DialogKind | null>(null);

  if (isError) {
    const apiError = toApiError(error);
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <Alert tone="danger" role="alert" title={apiError.status === 404 ? "This service does not exist" : "The service couldn't be loaded"}>
          <div className="flex flex-col items-start gap-3">
            <span>{apiError.status === 404 ? "Check the service number." : apiError.message}</span>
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
      <div role="status" aria-label="Loading service" className="flex flex-col gap-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-10 w-80" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Skeleton className="h-72 xl:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const s = service;
  const live = s.status === "active" || s.status === "suspended";

  function run(input: ServiceAction, done: string) {
    act.mutate(input, {
      onSuccess: () => toast({ title: done, tone: "success" }),
      onError: (e) => toast({ title: "That didn't work", description: toApiError(e).message, tone: "danger" }),
    });
  }

  const actions = (
    <div className="flex flex-wrap gap-2">
      <Can permission="services.edit">
        {s.status === "pending" ? <Button onClick={() => setDialog("activate")}>Activate</Button> : null}
        {s.status === "active" ? (
          <Button variant="secondary" onClick={() => setDialog("suspend")}>
            Suspend
          </Button>
        ) : null}
        {s.status === "suspended" ? (
          <Button loading={act.isPending} onClick={() => run({ action: "unsuspend" }, "Service running again")}>
            Unsuspend
          </Button>
        ) : null}
        {live && s.nextDueOn && s.cycle !== "one_time" && s.lastInvoicedDueOn !== s.nextDueOn && !s.cancelRequest ? (
          <Button
            variant="secondary"
            loading={invoiceNow.isPending}
            onClick={() =>
              invoiceNow.mutate(undefined, {
                onSuccess: (r) => toast({ title: `Invoice ${r.number} made`, tone: "success" }),
                onError: (e) => toast({ title: "No invoice made", description: toApiError(e).message, tone: "danger" }),
              })
            }
          >
            Invoice now
          </Button>
        ) : null}
        <Button variant="secondary" onClick={() => setDialog("edit")}>
          Edit
        </Button>
        {s.status === "pending" || live ? (
          <Button variant="danger-outline" onClick={() => setDialog("cancel")}>
            Cancel
          </Button>
        ) : null}
      </Can>
      <Can permission="services.delete">
        {s.status !== "terminated" ? (
          <Button variant="danger-outline" onClick={() => setDialog("terminate")}>
            Terminate
          </Button>
        ) : null}
      </Can>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink />

      <PageHeader
        eyebrow={`${s.number} · ${s.groupName ?? s.type}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {s.domain || s.productName}
            <ServiceStatusPill status={s.status} />
          </span>
        }
        description={`${s.productName} · ${taka(s.amount)} ${s.cycleLabel.toLowerCase()} · ${s.account.name ?? "-"}`}
        actions={actions}
      />

      {s.pendingAction ? (
        <Alert tone="warning" title={`To do: ${ACTION_LABELS[s.pendingAction]}`}>
          <div className="flex flex-col items-start gap-3">
            <span>
              {s.pendingAction === "create"
                ? "The first invoice is paid. Create the account on the panel, then click Activate: the client gets an email with the details."
                : "The panel is not connected yet, so do this step on the panel by hand, then mark it done."}
            </span>
            {s.pendingAction !== "create" ? (
              <Can permission="services.edit">
                <Button size="sm" loading={act.isPending} onClick={() => run({ action: "action-done" }, "Marked as done")}>
                  I did it, mark done
                </Button>
              </Can>
            ) : null}
          </div>
        </Alert>
      ) : null}

      {s.cancelRequest ? (
        <Alert tone="danger" title={s.cancelRequest.type === "immediate" ? "The client asked to cancel now" : "The client asked to cancel at the end of the period"}>
          {s.cancelRequest.type === "immediate" ? "It ends with the next daily run." : `It runs until ${s.nextDueOn ? formatShortDate(s.nextDueOn) : "the due date"} and is not renewed.`}
          {s.cancelRequest.reason ? ` Reason: ${s.cancelRequest.reason}` : ""}
        </Alert>
      ) : null}

      {s.status === "suspended" && s.suspendReason ? (
        <Alert tone="danger" title={s.suspendedForOverdue ? "Suspended for an overdue invoice" : "Suspended by staff"}>
          {s.suspendReason}
          {s.suspendedForOverdue ? " It starts again by itself when the invoice is paid." : ""}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-4 md:gap-6 xl:col-span-2">
          <Card padding="md">
            <h2 className="text-base font-extrabold">Details</h2>
            <dl className="flex flex-col gap-2">
              <Row label="Plan">
                {s.productName}
                {s.groupName ? <span className="font-normal text-text-muted"> · {s.groupName}</span> : null}
              </Row>
              <Row label="Domain">{s.domain ?? <span className="font-normal text-text-muted">-</span>}</Row>
              <Row label="Price">
                {taka(s.amount)} <span className="font-normal text-text-muted">{s.cycleLabel.toLowerCase()}, before VAT</span>
              </Row>
              <Row label="Server">{s.server ? `${s.server.name}${s.server.hostname ? ` (${s.server.hostname})` : ""}` : <span className="font-normal text-text-muted">Not chosen</span>}</Row>
              <Row label="Username">{s.username ? <span className="font-mono">{s.username}</span> : <span className="font-normal text-text-muted">-</span>}</Row>
              {s.dedicatedIp ? <Row label="Dedicated IP">{s.dedicatedIp}</Row> : null}
              <Row label="Client sign-in">
                {s.panelUrl ? (
                  <a href={s.panelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary">
                    {s.panelUrl}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ) : (
                  <span className="font-normal text-text-muted">No link (set it on the server or here)</span>
                )}
              </Row>
              <Row label="Activated">{s.activatedOn ? formatShortDate(s.activatedOn) : <span className="font-normal text-text-muted">Not yet</span>}</Row>
              <Row label="Next due">{s.nextDueOn ? formatShortDate(s.nextDueOn) : <span className="font-normal text-text-muted">-</span>}</Row>
              {s.notes ? (
                <Row label="Staff notes">
                  <span className="font-normal whitespace-pre-line">{s.notes}</span>
                </Row>
              ) : null}
            </dl>
          </Card>

          <Card padding="md">
            <h2 className="text-base font-extrabold">Invoices</h2>
            {s.invoices && s.invoices.length > 0 ? (
              <ul className="m-0 flex list-none flex-col divide-y divide-divider p-0">
                {s.invoices.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-col">
                      <Link href={`/invoices/${inv.id}`} className="text-sm font-bold hover:text-primary">
                        {inv.number}
                      </Link>
                      <span className="text-xs text-text-muted">
                        {inv.isRenewal ? "Renewal" : "First invoice"}
                        {inv.dueOn ? ` · due ${formatShortDate(inv.dueOn)}` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold tabular-nums">{taka(inv.total)}</span>
                      <InvoiceStatusPill status={inv.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-text-muted">No invoices yet.</p>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4 md:gap-6">
          <Card padding="md">
            <h2 className="text-base font-extrabold">Client</h2>
            <dl className="flex flex-col gap-2">
              <Row label="Account">
                <Link href={`/clients/${s.account.id}`} className="hover:text-primary">
                  {s.account.name ?? "-"}
                </Link>
              </Row>
              {s.orderId ? (
                <Row label="Order">
                  <Link href={`/orders/${s.orderId}`} className="hover:text-primary">
                    Open the order
                  </Link>
                </Row>
              ) : null}
              {s.createdAt ? <Row label="Ordered">{formatShortDate(s.createdAt.slice(0, 10))}</Row> : null}
            </dl>
          </Card>

          <Card padding="md">
            <h2 className="text-base font-extrabold">History</h2>
            {s.events && s.events.length > 0 ? (
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {s.events.map((e, i) => (
                  <li key={i} className="flex flex-col gap-0.5 border-l-2 border-divider pl-3">
                    <span className="text-sm font-semibold">{EVENT_LABELS[e.type] ?? e.type}</span>
                    {eventText(e) ? <span className="text-xs text-text-secondary">{eventText(e)}</span> : null}
                    <span className="text-xs text-text-muted">
                      {formatShortDate(e.createdAt.slice(0, 10))}
                      {e.by ? ` · ${e.by}` : " · automatic"}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-text-muted">Nothing yet.</p>
            )}
          </Card>
        </div>
      </div>

      {dialog === "activate" ? <ActivateDialog service={s} onClose={() => setDialog(null)} /> : null}
      {dialog === "edit" ? <EditDialog service={s} onClose={() => setDialog(null)} /> : null}
      {dialog === "suspend" || dialog === "cancel" || dialog === "terminate" ? <ReasonDialog service={s} kind={dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

function ActivateDialog({ service, onClose }: { service: Service; onClose: () => void }) {
  const { can } = useAuth();
  const servers = useServers(can("servers.view"));
  const act = useServiceAction(service.id);
  const [serverId, setServerId] = useState(service.server?.id ?? "");
  const [username, setUsername] = useState(service.username ?? "");
  const [domain, setDomain] = useState(service.domain ?? "");
  const [nextDue, setNextDue] = useState("");
  const [message, setMessage] = useState("");
  const error = act.error ? toApiError(act.error) : null;

  function submit() {
    act.mutate(
      {
        action: "activate",
        body: {
          server_id: serverId || undefined,
          username: username.trim() || undefined,
          domain: domain.trim() || undefined,
          next_due_on: nextDue || undefined,
          message: message.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Service activated", description: "The client got an email with the details.", tone: "success" });
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Activate ${service.domain || service.productName}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button loading={act.isPending} onClick={submit}>
            Activate and email the client
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">Create the account on the panel first. The client gets these details by email.</p>
        <Select label="Server" value={serverId} onChange={(e) => setServerId(e.target.value)} hint={servers.data?.length === 0 ? "Add your servers on the Servers page." : undefined}>
          <option value="">No server</option>
          {servers.data?.map((s) => (
            <option key={s.id} value={s.id} disabled={!s.isActive}>
              {s.name}
              {s.hostname ? ` (${s.hostname})` : ""}
            </option>
          ))}
        </Select>
        <Input label="Panel username" value={username} maxLength={100} onChange={(e) => setUsername(e.target.value)} />
        <Input label="Domain" value={domain} maxLength={253} onChange={(e) => setDomain(e.target.value)} />
        <Input label="Next due date" type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} hint={`Leave empty for one cycle from today (${service.cycleLabel.toLowerCase()}).`} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="activate-message" className="text-sm font-semibold">
            Message to the client
          </label>
          <textarea id="activate-message" rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className={textareaClass} placeholder="Optional. For example the password, or how to point the domain." />
          <p className="text-[13px] text-text-muted">Only in the email, not saved here.</p>
        </div>
      </div>
    </Dialog>
  );
}

function ReasonDialog({ service, kind, onClose }: { service: Service; kind: "suspend" | "cancel" | "terminate"; onClose: () => void }) {
  const act = useServiceAction(service.id);
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const error = act.error ? toApiError(act.error) : null;
  const copy = {
    suspend: { title: "Suspend", text: "The client is emailed the reason. The site stops until you unsuspend it.", button: "Suspend service", done: "Service suspended" },
    cancel: { title: "Cancel", text: "It ends now. Unpaid invoices of this service are cancelled. The client is emailed.", button: "Cancel service", done: "Service cancelled" },
    terminate: { title: "Terminate", text: "It is removed for good. Unpaid invoices of this service are cancelled. The client is emailed.", button: "Terminate service", done: "Service terminated" },
  }[kind];

  function submit() {
    setFieldError("");
    if (kind === "suspend" && !reason.trim()) return setFieldError("Tell the client why.");
    act.mutate(
      kind === "suspend" ? { action: "suspend", body: { reason: reason.trim() } } : { action: kind, body: { reason: reason.trim() || undefined } },
      {
        onSuccess: () => {
          toast({ title: copy.done, tone: "success" });
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${copy.title} ${service.domain || service.productName}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button variant={kind === "suspend" ? "primary" : "danger-outline"} loading={act.isPending} onClick={submit}>
            {copy.button}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">{copy.text}</p>
        <Input
          label={kind === "suspend" ? "Reason (the client sees it)" : "Reason (optional, the client sees it)"}
          value={reason}
          maxLength={255}
          onChange={(e) => setReason(e.target.value)}
          error={fieldError || undefined}
        />
      </div>
    </Dialog>
  );
}

function EditDialog({ service, onClose }: { service: Service; onClose: () => void }) {
  const { can } = useAuth();
  const servers = useServers(can("servers.view"));
  const update = useUpdateService(service.id);
  const [form, setForm] = useState({
    domain: service.domain ?? "",
    server_id: service.server?.id ?? "",
    username: service.username ?? "",
    dedicated_ip: service.dedicatedIp ?? "",
    login_url: service.loginUrl ?? "",
    amount: (service.amount / 100).toString(),
    cycle: service.cycle,
    next_due_on: service.nextDueOn ?? "",
    notes: service.notes ?? "",
  });
  const [amountError, setAmountError] = useState("");
  const error = update.error ? toApiError(update.error) : null;
  const fieldError = (name: string) => error?.fieldErrors?.[name]?.[0];
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  function submit() {
    setAmountError("");
    const value = Number(form.amount.replace(/,/g, ""));
    if (!Number.isFinite(value) || value < 0) return setAmountError("Enter the price in taka, like 500 or 499.50.");
    const blank = (v: string) => (v.trim() ? v.trim() : null);
    update.mutate(
      {
        domain: blank(form.domain),
        server_id: form.server_id || null,
        username: blank(form.username),
        dedicated_ip: blank(form.dedicated_ip),
        login_url: blank(form.login_url),
        amount: Math.round(value * 100),
        cycle: form.cycle,
        next_due_on: form.next_due_on || null,
        notes: blank(form.notes),
      },
      {
        onSuccess: () => {
          toast({ title: "Service saved", tone: "success" });
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${service.number}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button loading={update.isPending} onClick={submit}>
            Save
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && !error.fieldErrors ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <Input label="Domain" value={form.domain} maxLength={253} onChange={(e) => set({ domain: e.target.value })} error={fieldError("domain")} />
        <Select label="Server" value={form.server_id} onChange={(e) => set({ server_id: e.target.value })}>
          <option value="">No server</option>
          {servers.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Panel username" value={form.username} maxLength={100} onChange={(e) => set({ username: e.target.value })} error={fieldError("username")} />
          <Input label="Dedicated IP" value={form.dedicated_ip} onChange={(e) => set({ dedicated_ip: e.target.value })} error={fieldError("dedicated_ip")} />
        </div>
        <Input label="Client sign-in link" value={form.login_url} placeholder="Leave empty to use the server's" onChange={(e) => set({ login_url: e.target.value })} error={fieldError("login_url")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Price in taka, before VAT" inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} error={amountError || fieldError("amount")} hint="Billed every cycle from the next renewal." />
          <Select label="Billing cycle" value={form.cycle} onChange={(e) => set({ cycle: e.target.value })}>
            {CYCLES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <Input label="Next due date" type="date" value={form.next_due_on} onChange={(e) => set({ next_due_on: e.target.value })} error={fieldError("next_due_on")} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="service-notes" className="text-sm font-semibold">
            Notes for staff
          </label>
          <textarea id="service-notes" rows={3} maxLength={5000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={textareaClass} />
        </div>
      </div>
    </Dialog>
  );
}
