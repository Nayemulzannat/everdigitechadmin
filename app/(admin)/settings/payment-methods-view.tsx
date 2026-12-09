"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Checkbox, Input, Select, Skeleton, StatusPill } from "@/components/ui";
import { toApiError } from "@/lib/api/errors";
import { usePaymentMethodSettings, useUpdatePaymentMethodSettings, type AccountType, type BankSettings, type PaymentMethodSettings, type WalletSettings } from "@/lib/api/payments";
import { toast } from "@/lib/toast";

const WALLETS = ["bkash", "nagad", "rocket"] as const;
type Wallet = (typeof WALLETS)[number];

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "personal", label: "Personal (Send Money)" },
  { value: "agent", label: "Agent (Cash Out)" },
  { value: "merchant", label: "Merchant (Payment)" },
];

const MAX_BANKS = 10;

/** A bank in the form: `uid` is only a React key (a new bank has no id until it is saved). */
type BankRow = BankSettings & { uid: string };

let nextUid = 1;
const withUid = (b: BankSettings): BankRow => ({ ...b, uid: `bank-${nextUid++}` });
const blankBank = (): BankRow => withUid({ id: "", enabled: true, bank_name: "", account_name: "", account_number: "", branch: "", routing_number: "", instructions: "" });

const textareaClass = "w-full resize-y rounded-control border border-input-border bg-surface p-3 text-sm outline-none focus:border-primary disabled:bg-surface-muted";

export function PaymentMethodsView() {
  const settings = usePaymentMethodSettings();

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Payment methods"
      />
      {settings.data ? (
        <MethodsForm initial={settings.data} />
      ) : settings.isError ? (
        <Alert tone="danger" role="alert">
          {toApiError(settings.error).message}
        </Alert>
      ) : (
        <div role="status" aria-label="Loading" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      )}
    </div>
  );
}

function MethodsForm({ initial }: { initial: PaymentMethodSettings }) {
  const { can } = useAuth();
  const canEdit = can("settings.edit");
  const update = useUpdatePaymentMethodSettings();
  const [values, setValues] = useState<Omit<PaymentMethodSettings, "banks">>(initial);
  const [banks, setBanks] = useState<BankRow[]>(() => initial.banks.map(withUid));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");

  const setWallet = (key: Wallet, patch: Partial<WalletSettings>) => setValues((v) => ({ ...v, [key]: { ...v[key], ...patch } }));
  const setBank = (uid: string, patch: Partial<BankSettings>) => setBanks((list) => list.map((b) => (b.uid === uid ? { ...b, ...patch } : b)));
  const removeBank = (uid: string) => setBanks((list) => list.filter((b) => b.uid !== uid));

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setBanner("");
    const found: Record<string, string> = {};
    for (const key of WALLETS) {
      const w = values[key];
      const number = w.number.replace(/\D/g, "");
      if (w.number.trim() && !/^01[3-9]\d{8}$/.test(number)) found[`${key}.number`] = "Enter an 11 digit mobile number, like 01711223344.";
      else if (w.enabled && !number) found[`${key}.number`] = `Enter the ${w.label} number before you switch it on.`;
    }
    banks.forEach((bank, index) => {
      if (!bank.enabled) return;
      for (const field of ["bank_name", "account_name", "account_number"] as const) {
        if (!bank[field].trim()) found[`banks.${index}.${field}`] = "Fill this in before you switch this bank on.";
      }
    });
    if (Object.keys(found).length) return setErrors(found);

    const body: PaymentMethodSettings = {
      ...values,
      bkash: { ...values.bkash, number: values.bkash.number.replace(/\D/g, "") },
      nagad: { ...values.nagad, number: values.nagad.number.replace(/\D/g, "") },
      rocket: { ...values.rocket, number: values.rocket.number.replace(/\D/g, "") },
      banks: banks.map((b) => ({ id: b.id, enabled: b.enabled, bank_name: b.bank_name, account_name: b.account_name, account_number: b.account_number, branch: b.branch, routing_number: b.routing_number, instructions: b.instructions })),
    };
    update.mutate(body, {
      onSuccess: (saved) => {
        setValues(saved);
        setBanks(saved.banks.map(withUid));
        toast({ title: "Payment methods saved", tone: "success" });
      },
      onError: (raw) => {
        const error = toApiError(raw);
        const fields: Record<string, string> = {};
        for (const [field, messages] of Object.entries(error.fieldErrors ?? {})) fields[field] = messages[0] ?? error.message;
        if (Object.keys(fields).length) setErrors(fields);
        else setBanner(error.message);
      },
    });
  }

  const onCount = [...WALLETS.map((k) => values[k].enabled), ...banks.map((b) => b.enabled)].filter(Boolean).length;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 md:gap-6">
      {banner ? (
        <Alert tone="danger" role="alert">
          {banner}
        </Alert>
      ) : null}
      {!canEdit ? <Alert tone="info">You can see these settings. Changing them needs the settings.edit permission.</Alert> : null}
      {onCount === 0 ? (
        <Alert tone="warning" title="Every method is off">
          Clients can&apos;t send a payment from their invoice until you switch at least one on.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
        {WALLETS.map((key) => {
          const w = values[key];
          return (
            <Card key={key} padding="md">
              <MethodHeader label={w.label} enabled={w.enabled} disabled={!canEdit} onToggle={(enabled) => setWallet(key, { enabled })} />
              <Input
                label={`${w.label} number`}
                inputMode="tel"
                value={w.number}
                disabled={!canEdit}
                onChange={(e) => setWallet(key, { number: e.target.value })}
                error={errors[`${key}.number`]}
                placeholder="01XXXXXXXXX"
              />
              <Select label="Account type" value={w.account_type} disabled={!canEdit} onChange={(e) => setWallet(key, { account_type: e.target.value as AccountType })} hint="Clients see it, so they choose Send Money, Cash Out or Payment in the app.">
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
              <Instructions id={`${key}-instructions`} value={w.instructions} disabled={!canEdit} onChange={(instructions) => setWallet(key, { instructions })} error={errors[`${key}.instructions`]} />
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 md:gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Bank accounts</h2>
            <p className="text-sm text-text-muted">Clients choose which account they sent to, so you know which statement to check.</p>
          </div>
          {canEdit ? (
            <Button type="button" variant="secondary" disabled={banks.length >= MAX_BANKS} onClick={() => setBanks((list) => [...list, blankBank()])}>
              <Plus aria-hidden="true" className="mr-2 size-4" />
              Add bank
            </Button>
          ) : null}
        </div>

        {banks.length === 0 ? (
          <Card padding="md">
            <p className="text-sm text-text-muted">No bank account yet. Add one to let clients pay by bank transfer.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
            {banks.map((bank, index) => {
              const err = (field: string) => errors[`banks.${index}.${field}`];
              return (
                <Card key={bank.uid} padding="md">
                  <MethodHeader label={bank.bank_name.trim() || `Bank ${index + 1}`} enabled={bank.enabled} disabled={!canEdit} onToggle={(enabled) => setBank(bank.uid, { enabled })} />
                  <Input label="Bank name" value={bank.bank_name} maxLength={100} disabled={!canEdit} onChange={(e) => setBank(bank.uid, { bank_name: e.target.value })} error={err("bank_name")} placeholder="City Bank PLC" />
                  <Input label="Account name" value={bank.account_name} maxLength={100} disabled={!canEdit} onChange={(e) => setBank(bank.uid, { account_name: e.target.value })} error={err("account_name")} />
                  <Input label="Account number" value={bank.account_number} maxLength={50} disabled={!canEdit} onChange={(e) => setBank(bank.uid, { account_number: e.target.value })} error={err("account_number")} />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label="Branch" value={bank.branch} maxLength={100} disabled={!canEdit} onChange={(e) => setBank(bank.uid, { branch: e.target.value })} error={err("branch")} hint="Optional" />
                    <Input label="Routing number" value={bank.routing_number} maxLength={20} disabled={!canEdit} onChange={(e) => setBank(bank.uid, { routing_number: e.target.value })} error={err("routing_number")} hint="Optional" />
                  </div>
                  <Instructions id={`${bank.uid}-instructions`} value={bank.instructions} disabled={!canEdit} onChange={(instructions) => setBank(bank.uid, { instructions })} error={err("instructions")} />
                  {canEdit ? (
                    <div className="flex justify-end">
                      <Button type="button" size="sm" variant="ghost" onClick={() => removeBank(bank.uid)}>
                        <Trash2 aria-hidden="true" className="mr-2 size-4" />
                        Remove this bank
                      </Button>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
        {canEdit && banks.length > 0 ? <p className="text-[13px] text-text-muted">A removed bank disappears for clients when you save. Payments already sent to it keep its details.</p> : null}
      </div>

      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" loading={update.isPending}>
            Save payment methods
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function MethodHeader({ label, enabled, disabled, onToggle }: { label: string; enabled: boolean; disabled: boolean; onToggle: (enabled: boolean) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-extrabold">
        {label}
        <StatusPill tone={enabled ? "success" : "neutral"}>{enabled ? "On" : "Off"}</StatusPill>
      </h2>
      <Checkbox label="Show to clients" checked={enabled} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} />
    </div>
  );
}

function Instructions({ id, value, disabled, onChange, error }: { id: string; value: string; disabled: boolean; onChange: (v: string) => void; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-bold text-text-secondary">
        Instructions for the client
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={2000}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={textareaClass}
        placeholder="For example: Use Send Money and write the invoice number as the reference. Add the bKash charge."
      />
      {error ? <p className="text-[13px] font-semibold text-danger">{error}</p> : <p className="text-[13px] text-text-muted">Optional. Shown under the number.</p>}
    </div>
  );
}
