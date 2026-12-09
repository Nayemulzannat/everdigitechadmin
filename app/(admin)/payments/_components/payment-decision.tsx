"use client";

import { useState } from "react";
import { Alert, Button, Dialog, Input, StatusPill, type StatusTone } from "@/components/ui";
import { Can } from "@/components/auth";
import { PAYMENT_LABELS, useDecidePayment, type Payment, type PaymentStatus } from "@/lib/api/payments";
import { toApiError } from "@/lib/api/errors";
import { formatBDT } from "@/lib/format";
import { toast } from "@/lib/toast";

export const PAYMENT_TONES: Record<PaymentStatus, StatusTone> = { pending: "warning", approved: "success", rejected: "danger" };

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  return <StatusPill tone={PAYMENT_TONES[status]}>{PAYMENT_LABELS[status]}</StatusPill>;
}

export type Decision = "approve" | "reject";

/** Approve / Reject for a pending payment (staff with payments.approve). */
export function PaymentDecisionButtons({ payment, onDecide, size = "sm" }: { payment: Payment; onDecide: (d: Decision) => void; size?: "sm" | "md" }) {
  if (payment.status !== "pending") return null;

  return (
    <Can permission="payments.approve">
      <div className="flex flex-wrap justify-end gap-1.5">
        <Button size={size} onClick={() => onDecide("approve")}>
          Approve
        </Button>
        <Button size={size} variant="danger-outline" onClick={() => onDecide("reject")}>
          Reject
        </Button>
      </div>
    </Can>
  );
}

const taka = (paisa: number) => formatBDT(paisa / 100);

/** Approve asks what really arrived (defaults to what the client typed); reject asks for the reason the client sees. */
export function PaymentDecisionDialog({ payment, decision, onClose }: { payment: Payment; decision: Decision; onClose: () => void }) {
  const decide = useDecidePayment();
  const [amount, setAmount] = useState((payment.amount / 100).toString());
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const error = decide.error ? toApiError(decide.error) : null;
  const approve = decision === "approve";
  const balance = payment.invoice?.balance ?? payment.amount;

  function submit() {
    setFieldError("");
    if (approve) {
      const value = Number(amount.replace(/,/g, ""));
      if (!amount.trim() || !Number.isFinite(value) || value <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount.replace(/,/g, "").trim())) {
        return setFieldError("Enter the amount in taka, like 1150 or 1150.50.");
      }
      const paisa = Math.round(value * 100);
      if (paisa > balance) return setFieldError(`At most ${taka(balance)}, what is due on the invoice.`);
      decide.mutate(
        { id: payment.id, decision: "approve", amount: paisa === payment.amount ? null : paisa, note: note.trim() || null },
        {
          onSuccess: (p) => {
            toast({ title: `Payment ${p.number} approved`, description: p.invoice?.status === "paid" ? `Invoice ${p.invoice.number} is now paid.` : undefined, tone: "success" });
            onClose();
          },
        },
      );
    } else {
      if (!reason.trim()) return setFieldError("Tell the client why, so they can fix it.");
      decide.mutate(
        { id: payment.id, decision: "reject", reason: reason.trim() },
        {
          onSuccess: (p) => {
            toast({ title: `Payment ${p.number} rejected`, tone: "success" });
            onClose();
          },
        },
      );
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${approve ? "Approve" : "Reject"} ${payment.number}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button variant={approve ? "primary" : "danger-outline"} loading={decide.isPending} onClick={submit}>
            {approve ? "Approve payment" : "Reject payment"}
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
        <p className="text-[15px] text-text-secondary">
          {payment.methodLabel} · {taka(payment.amount)} from {payment.sender} · TrxID <strong className="text-text">{payment.transactionId}</strong>
        </p>
        {approve ? (
          <>
            <p className="text-[15px] text-text-secondary">
              Approve only after you find this transaction on the {payment.method === "bank" ? "bank" : payment.methodLabel} statement. The client is emailed, and
              the invoice becomes paid when it is covered.
            </p>
            <Input
              label="Amount received, in taka"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              error={fieldError || undefined}
              hint={`Change it if a different amount arrived. Due on the invoice: ${taka(balance)}.`}
            />
            <Input label="Note for the team" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </>
        ) : (
          <>
            <p className="text-[15px] text-text-secondary">The client is emailed with your reason and can send the payment again.</p>
            <Input
              label="Reason (the client sees it)"
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              error={fieldError || undefined}
              placeholder="For example: We could not find this transaction ID on our statement."
            />
          </>
        )}
      </div>
    </Dialog>
  );
}
