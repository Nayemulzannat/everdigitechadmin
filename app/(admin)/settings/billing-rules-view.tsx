"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert, Button, Card, Checkbox, Input, Skeleton } from "@/components/ui";
import { toApiError } from "@/lib/api/errors";
import { useBillingRules, useUpdateBillingRules, type BillingRules } from "@/lib/api/services";
import { toast } from "@/lib/toast";

/** Settings > Billing automation: what the daily billing job does, and when. */
export function BillingRulesView() {
  const rules = useBillingRules();

  return (
    <section id="billing-rules" className="flex scroll-mt-24 flex-col gap-3">
      <div>
        <h2 className="text-lg font-extrabold">Billing automation</h2>
        <p className="text-[13px] text-text-muted">The daily job (00:20) uses these for every hosting service and invoice. Changes count from the next run.</p>
      </div>
      {rules.data ? (
        <RulesForm initial={rules.data} />
      ) : rules.isError ? (
        <Alert tone="danger" role="alert">
          {toApiError(rules.error).message}
        </Alert>
      ) : (
        <Skeleton className="h-80" />
      )}
    </section>
  );
}

const toList = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n > 0))];

function RulesForm({ initial }: { initial: BillingRules }) {
  const { can } = useAuth();
  const canEdit = can("settings.edit");
  const update = useUpdateBillingRules();
  const [form, setForm] = useState({
    invoice_days_before: String(initial.invoice_days_before),
    reminder_days_before: initial.reminder_days_before.join(", "),
    overdue_reminder_days: initial.overdue_reminder_days.join(", "),
    auto_suspend: initial.auto_suspend,
    suspend_after_days: String(initial.suspend_after_days),
    auto_terminate: initial.auto_terminate,
    terminate_after_days: String(initial.terminate_after_days),
  });
  const error = update.error ? toApiError(update.error) : null;
  const fieldError = (name: string) => error?.fieldErrors?.[name]?.[0] ?? Object.entries(error?.fieldErrors ?? {}).find(([k]) => k.startsWith(`${name}.`))?.[1][0];
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const days = (v: string) => v.replace(/\D/g, "");

  function submit(e: FormEvent) {
    e.preventDefault();
    update.mutate(
      {
        invoice_days_before: Number(form.invoice_days_before || 0),
        reminder_days_before: toList(form.reminder_days_before),
        overdue_reminder_days: toList(form.overdue_reminder_days),
        auto_suspend: form.auto_suspend,
        suspend_after_days: Number(form.suspend_after_days || 0),
        auto_terminate: form.auto_terminate,
        terminate_after_days: Number(form.terminate_after_days || 0),
      },
      {
        onSuccess: (saved) => {
          setForm((f) => ({ ...f, reminder_days_before: saved.reminder_days_before.join(", "), overdue_reminder_days: saved.overdue_reminder_days.join(", ") }));
          toast({ title: "Billing rules saved", tone: "success" });
        },
      },
    );
  }

  return (
    <form onSubmit={submit}>
      <Card padding="md" className="gap-5">
        {error && !error.fieldErrors ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}

        <fieldset disabled={!canEdit} className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h3 className="text-sm font-extrabold">Invoices and reminders</h3>
            <Input
              label="Make the renewal invoice, days before the due date"
              inputMode="numeric"
              value={form.invoice_days_before}
              onChange={(e) => set({ invoice_days_before: days(e.target.value) })}
              error={fieldError("invoice_days_before")}
              hint="The client gets it by email."
            />
            <Input
              label="Reminders, days before the due date"
              value={form.reminder_days_before}
              onChange={(e) => set({ reminder_days_before: e.target.value })}
              error={fieldError("reminder_days_before")}
              hint="Up to 5, separated by commas, like 3, 1. Leave empty for none."
            />
            <Input
              label="Overdue reminders, days after the due date"
              value={form.overdue_reminder_days}
              onChange={(e) => set({ overdue_reminder_days: e.target.value })}
              error={fieldError("overdue_reminder_days")}
              hint="Like 1, 3. Leave empty for none."
            />
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-sm font-extrabold">Unpaid renewals</h3>
            <Checkbox label="Suspend the service automatically" checked={form.auto_suspend} onChange={(e) => set({ auto_suspend: e.target.checked })} />
            <Input
              label="Suspend, days after the due date"
              inputMode="numeric"
              value={form.suspend_after_days}
              disabled={!form.auto_suspend}
              onChange={(e) => set({ suspend_after_days: days(e.target.value) })}
              error={fieldError("suspend_after_days")}
              hint="It starts again by itself when the client pays."
            />
            <Checkbox label="Terminate the service automatically" checked={form.auto_terminate} onChange={(e) => set({ auto_terminate: e.target.checked })} />
            <Input
              label="Terminate, days after the due date"
              inputMode="numeric"
              value={form.terminate_after_days}
              disabled={!form.auto_terminate}
              onChange={(e) => set({ terminate_after_days: days(e.target.value) })}
              error={fieldError("terminate_after_days")}
              hint="Only services suspended for not paying. Must be more than the suspend days."
            />
          </div>
        </fieldset>

        {canEdit ? (
          <div className="flex justify-end">
            <Button type="submit" loading={update.isPending}>
              Save billing rules
            </Button>
          </div>
        ) : (
          <p className="text-[13px] text-text-muted">You can see these rules. Ask a Super Admin to change them.</p>
        )}
      </Card>
    </form>
  );
}
