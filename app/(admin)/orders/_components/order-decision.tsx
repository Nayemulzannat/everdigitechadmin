"use client";

import { useState } from "react";
import { Alert, Button, Dialog, Input, StatusPill, type StatusTone } from "@/components/ui";
import { Can } from "@/components/auth";
import { ORDER_LABELS, useDecideOrder, type Order, type OrderDecision, type OrderStatus } from "@/lib/api/orders";
import { toApiError } from "@/lib/api/errors";
import { formatBDT } from "@/lib/format";
import { toast } from "@/lib/toast";

export const ORDER_TONES: Record<OrderStatus, StatusTone> = { pending: "warning", active: "success", cancelled: "neutral", fraud: "danger" };
export const INVOICE_TONES: Record<string, StatusTone> = { paid: "success", unpaid: "warning", overdue: "danger", draft: "neutral", cancelled: "neutral", refunded: "neutral" };

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  return <StatusPill tone={ORDER_TONES[status]}>{ORDER_LABELS[status]}</StatusPill>;
}

/** Accept / Cancel / Fraud buttons for a pending order (staff with orders.approve). Nothing for a decided order. */
export function OrderDecisionButtons({ order, onDecide, size = "sm" }: { order: Order; onDecide: (decision: OrderDecision) => void; size?: "sm" | "md" }) {
  if (order.status !== "pending") return null;

  return (
    <Can permission="orders.approve">
      <div className="flex flex-wrap justify-end gap-1.5">
        <Button size={size} onClick={() => onDecide("approve")}>
          Accept
        </Button>
        <Button size={size} variant="secondary" onClick={() => onDecide("cancel")}>
          Cancel
        </Button>
        <Button size={size} variant="danger-outline" onClick={() => onDecide("fraud")}>
          Fraud
        </Button>
      </div>
    </Can>
  );
}

const COPY: Record<OrderDecision, { title: string; text: string; button: string; done: string; reason: boolean }> = {
  approve: {
    title: "Accept order",
    text: "The order becomes active. Its invoice stays as it is: mark it paid when the money arrives.",
    button: "Accept order",
    done: "accepted",
    reason: false,
  },
  cancel: {
    title: "Cancel order",
    text: "The order is cancelled and its unpaid invoice is cancelled too. A paid invoice stays: refund it yourself.",
    button: "Cancel order",
    done: "cancelled",
    reason: true,
  },
  fraud: {
    title: "Mark as fraud",
    text: "The order is marked as fraud and its unpaid invoice is cancelled. Check the client account too.",
    button: "Mark as fraud",
    done: "marked as fraud",
    reason: true,
  },
};

/** Confirms a decision on a pending order, with an optional reason for cancel and fraud (staff only). */
export function OrderDecisionDialog({ order, decision, onClose }: { order: Order; decision: OrderDecision; onClose: () => void }) {
  const decide = useDecideOrder();
  const [reason, setReason] = useState("");
  const copy = COPY[decision];
  const error = decide.error ? toApiError(decide.error) : null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${copy.title} ${order.number}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button
            variant={decision === "approve" ? "primary" : "danger-outline"}
            loading={decide.isPending}
            onClick={() =>
              decide.mutate(
                { id: order.id, decision, reason: reason.trim() || null },
                {
                  onSuccess: () => {
                    toast({ title: `Order ${order.number} ${copy.done}`, tone: "success" });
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
        {error ? (
          <Alert tone="danger" role="alert">
            {error.message}
          </Alert>
        ) : null}
        <p className="text-[15px] text-text-secondary">
          {order.client.accountName ?? "Client"} · {formatBDT(order.total / 100)}
        </p>
        <p className="text-[15px] text-text-secondary">{copy.text}</p>
        {copy.reason ? <Input label="Reason" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} placeholder="Optional, for the team" /> : null}
      </div>
    </Dialog>
  );
}
