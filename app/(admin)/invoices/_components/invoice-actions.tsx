"use client";

import { useState } from "react";
import { Alert, Button, Dialog, Input, StatusPill, type StatusTone } from "@/components/ui";
import { Can } from "@/components/auth";
import { INVOICE_LABELS, useInvoiceAction, type Invoice, type InvoiceAction, type InvoiceStatus } from "@/lib/api/invoices";
import { toApiError } from "@/lib/api/errors";
import { formatBDT } from "@/lib/format";
import { toast } from "@/lib/toast";

export const INVOICE_STATUS_TONES: Record<InvoiceStatus, StatusTone> = {
  draft: "neutral",
  unpaid: "warning",
  overdue: "danger",
  paid: "success",
  cancelled: "neutral",
  refunded: "info",
};

export function InvoiceStatusPill({ status }: { status: InvoiceStatus }) {
  return <StatusPill tone={INVOICE_STATUS_TONES[status]}>{INVOICE_LABELS[status]}</StatusPill>;
}

const isOpen = (status: InvoiceStatus) => status === "unpaid" || status === "overdue";

/** Issue (draft), Mark paid and Cancel (open or draft), for staff with invoices.edit. Nothing for a closed invoice. */
export function InvoiceActionButtons({ invoice, onAction, size = "sm" }: { invoice: Invoice; onAction: (action: InvoiceAction) => void; size?: "sm" | "md" }) {
  const draft = invoice.status === "draft";
  if (!draft && !isOpen(invoice.status)) return null;

  return (
    <Can permission="invoices.edit">
      <div className="flex flex-wrap justify-end gap-1.5">
        {draft ? (
          <Button size={size} onClick={() => onAction("issue")}>
            Issue
          </Button>
        ) : (
          <Button size={size} onClick={() => onAction("mark-paid")}>
            Mark paid
          </Button>
        )}
        <Button size={size} variant="ghost" onClick={() => onAction("cancel")}>
          Cancel
        </Button>
      </div>
    </Can>
  );
}

const COPY: Record<InvoiceAction, { title: string; text: string; button: string; done: string }> = {
  issue: { title: "Issue", text: "The draft becomes an unpaid invoice dated today, and the client can see it.", button: "Issue invoice", done: "issued" },
  "mark-paid": {
    title: "Mark paid",
    text: "Use this when the money came another way: bKash, Nagad, bank transfer or cash at the office.",
    button: "Mark as paid",
    done: "marked as paid",
  },
  cancel: { title: "Cancel", text: "The invoice is cancelled and nothing is owed on it any more.", button: "Cancel invoice", done: "cancelled" },
};

/** Confirms an invoice action. Mark paid asks how the money came (saved on the invoice). */
export function InvoiceActionDialog({ invoice, action, onClose }: { invoice: Invoice; action: InvoiceAction; onClose: () => void }) {
  const run = useInvoiceAction();
  const [note, setNote] = useState("");
  const copy = COPY[action];

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${copy.title} ${invoice.number}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button
            variant={action === "cancel" ? "danger-outline" : "primary"}
            loading={run.isPending}
            onClick={() =>
              run.mutate(
                { id: invoice.id, action, note: note.trim() || null },
                {
                  onSuccess: () => {
                    toast({ title: `Invoice ${invoice.number} ${copy.done}`, tone: "success" });
                    onClose();
                  },
                },
              )
            }
          >
            {copy.button}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {run.error ? (
          <Alert tone="danger" role="alert">
            {toApiError(run.error).message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">
          {invoice.client.accountName ?? "Client"} · {formatBDT(invoice.total / 100)}
        </p>
        <p className="text-[15px] text-text-secondary">{copy.text}</p>
        {action === "mark-paid" ? (
          <Input label="How was it paid?" value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="For example: bKash TrxID 8N7A6B5C4D" hint="Optional. Saved on the invoice." />
        ) : null}
      </div>
    </Dialog>
  );
}
