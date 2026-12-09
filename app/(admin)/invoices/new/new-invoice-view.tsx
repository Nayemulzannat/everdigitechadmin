"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/auth";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Checkbox, Input, SearchInput, Skeleton } from "@/components/ui";
import { useClient, useClients } from "@/lib/api/clients";
import { useCreateInvoice } from "@/lib/api/invoices";
import { useTaxSettings } from "@/lib/api/products";
import { toApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { formatBDT } from "@/lib/format";
import { toast } from "@/lib/toast";

type Line = { key: number; description: string; amount: string };
type Picked = { id: string; name: string; company: string | null };

let nextKey = 1;
const newLine = (): Line => ({ key: nextKey++, description: "", amount: "" });

/** Taka typed by staff ("1,500.50") to whole paisa, or null when it is not a positive amount. */
function toPaisa(value: string): number | null {
  const n = Number(value.replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

export function NewInvoiceView({ accountId }: { accountId: string | null }) {
  const router = useRouter();
  const { can } = useAuth();
  const create = useCreateInvoice();
  const tax = useTaxSettings(can("settings.view"));

  // undefined = staff have not chosen yet; then a client from the link (?account=id) is used.
  const [picked, setClient] = useState<Picked | null | undefined>(undefined);
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [dueOn, setDueOn] = useState("");
  const [notes, setNotes] = useState("");
  const [draft, setDraft] = useState(false);

  const preset = useClient(accountId ?? "", accountId !== null);
  const client: Picked | null = picked !== undefined ? picked : preset.data ? { id: preset.data.id, name: preset.data.name, company: preset.data.company } : null;

  const error = create.error ? toApiError(create.error) : null;
  const fieldError = (name: string) => error?.fieldErrors?.[name]?.[0];

  const subtotal = lines.reduce((sum, l) => sum + (toPaisa(l.amount) ?? 0), 0);
  const rate = tax.data?.rate ?? null;
  const taxAmount = rate === null ? null : tax.data?.inclusive ? Math.round(subtotal - subtotal / (1 + rate / 100)) : Math.round((subtotal * rate) / 100);
  const total = taxAmount === null ? null : tax.data?.inclusive ? subtotal : subtotal + taxAmount;

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!client) return;
    const items = lines
      .filter((l) => l.description.trim() !== "" || l.amount.trim() !== "")
      .map((l) => ({ description: l.description.trim(), amount: toPaisa(l.amount) ?? 0 }));

    create.mutate(
      { accountId: client.id, items, dueOn: dueOn || null, notes: notes.trim() || null, draft },
      {
        onSuccess: (invoice) => {
          toast({ title: draft ? `Draft ${invoice.number} saved` : `Invoice ${invoice.number} created`, tone: "success" });
          router.push(`/invoices/${invoice.id}`);
        },
      },
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Link href="/invoices" className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-text-muted no-underline hover:text-primary">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Invoices
      </Link>

      <PageHeader title="New invoice" />

      <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3" noValidate>
        <div className="flex flex-col gap-4 md:gap-6 xl:col-span-2">
          {error && !error.fieldErrors ? (
            <Alert tone="danger" role="alert">
              {error.message}
            </Alert>
          ) : null}

          <Card padding="md">
            <h2 className="text-base font-extrabold">Client</h2>
            {accountId && preset.isPending && !client ? <Skeleton className="h-11 w-full" /> : <ClientPicker value={client} onChange={setClient} error={fieldError("account_id")} />}
          </Card>

          <Card padding="md">
            <h2 className="text-base font-extrabold">Lines</h2>
            <ul className="flex flex-col gap-3">
              {lines.map((line, index) => (
                <li key={line.key} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <Input
                    label={`Line ${index + 1} description`}
                    hideLabel={index > 0}
                    className="min-w-0 flex-1"
                    value={line.description}
                    maxLength={255}
                    placeholder="For example: Website maintenance, November"
                    onChange={(e) => updateLine(line.key, { description: e.target.value })}
                    error={fieldError(`items.${index}.description`)}
                  />
                  <Input
                    label="Amount (৳)"
                    hideLabel={index > 0}
                    className="sm:w-40"
                    inputMode="decimal"
                    value={line.amount}
                    placeholder="0"
                    onChange={(e) => updateLine(line.key, { amount: e.target.value })}
                    error={fieldError(`items.${index}.amount`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    iconOnly
                    aria-label={`Remove line ${index + 1}`}
                    disabled={lines.length === 1}
                    className={cn(index === 0 && "sm:mt-[26px]")}
                    onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
            {fieldError("items") ? <p className="text-sm text-danger">{fieldError("items")}</p> : null}
            <div>
              <Button type="button" variant="secondary" size="sm" leadingIcon={<Plus aria-hidden="true" className="size-4" />} disabled={lines.length >= 50} onClick={() => setLines((all) => [...all, newLine()])}>
                Add line
              </Button>
            </div>
          </Card>

          <Card padding="md">
            <h2 className="text-base font-extrabold">Due date and notes</h2>
            <Input label="Due on" type="date" min={today} value={dueOn} onChange={(e) => setDueOn(e.target.value)} hint="Optional. Left empty it is due in 7 days." error={fieldError("due_on")} className="sm:max-w-xs" />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="invoice-notes" className="text-[13px] font-bold text-text-secondary">
                Notes for the client
              </label>
              <textarea
                id="invoice-notes"
                value={notes}
                rows={3}
                maxLength={2000}
                aria-describedby="invoice-notes-hint"
                onChange={(e) => setNotes(e.target.value)}
                className={cn("w-full resize-y rounded-control border border-input-border bg-surface p-3 text-sm outline-none focus:border-primary", fieldError("notes") && "border-danger")}
              />
              <p id="invoice-notes-hint" className={cn("text-xs", fieldError("notes") ? "text-danger" : "text-text-muted")}>
                {fieldError("notes") ?? "Optional. Shown on the invoice."}
              </p>
            </div>
          </Card>
        </div>

        {/* Summary */}
        <div className="flex flex-col gap-4 md:gap-6">
          <Card padding="md" className="xl:sticky xl:top-6">
            <h2 className="text-base font-extrabold">Summary</h2>
            <dl className="flex flex-col gap-1.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <dt className="text-text-muted">{tax.data?.inclusive ? "Lines (VAT included)" : "Subtotal"}</dt>
                <dd>{formatBDT(subtotal / 100)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">{tax.data ? `${tax.data.label} (${tax.data.rate}%)` : "VAT"}</dt>
                <dd>{taxAmount === null ? "Added on save" : formatBDT(taxAmount / 100)}</dd>
              </div>
              {total !== null ? (
                <div className="flex justify-between text-base font-extrabold">
                  <dt>Total</dt>
                  <dd>{formatBDT(total / 100)}</dd>
                </div>
              ) : null}
            </dl>
            <div>
              <Checkbox label="Save as a draft" checked={draft} onChange={(e) => setDraft(e.target.checked)} />
              <p className="text-xs text-text-muted">The client does not see a draft. Issue it later from the invoice page.</p>
            </div>
            <Button type="submit" loading={create.isPending} disabled={!client || subtotal === 0}>
              {draft ? "Save draft" : "Create invoice"}
            </Button>
            {!client ? <p className="text-xs text-text-muted">Choose a client first.</p> : null}
          </Card>
        </div>
      </form>
    </div>
  );
}

/** Search clients by name, company or email and choose one. */
function ClientPicker({ value, onChange, error }: { value: Picked | null; onChange: (client: Picked | null) => void; error?: string }) {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const results = useClients({ page: 1, status: "all", group: "all", search });

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(draft), 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface-muted px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate font-bold">{value.name}</p>
          {value.company ? <p className="truncate text-xs text-text-muted">{value.company}</p> : null}
        </div>
        <Button type="button" variant="ghost" size="sm" iconOnly aria-label="Choose another client" onClick={() => onChange(null)}>
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
    );
  }

  const items = search.trim() ? (results.data?.items ?? []).slice(0, 8) : [];

  return (
    <div className="flex flex-col gap-2">
      <SearchInput label="Find a client" placeholder="Name, company or email" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {search.trim() && results.isFetching && items.length === 0 ? <Skeleton className="h-11 w-full" /> : null}
      {search.trim() && !results.isFetching && items.length === 0 ? <p className="text-sm text-text-muted">No client matches “{search}”.</p> : null}
      {items.length > 0 ? (
        <ul className="flex flex-col overflow-hidden rounded-control border border-border">
          {items.map((c) => (
            <li key={c.id} className="border-t border-divider first:border-t-0">
              <button type="button" className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface-muted" onClick={() => onChange({ id: c.id, name: c.name, company: c.company })}>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{c.name}</span>
                  <span className="block truncate text-xs text-text-muted">{[c.company, c.email].filter(Boolean).join(" · ")}</span>
                </span>
                {c.status !== "active" ? <span className="shrink-0 text-xs text-text-muted capitalize">{c.status}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
