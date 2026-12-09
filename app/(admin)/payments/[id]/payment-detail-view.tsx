"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { Alert, Button, Card, Skeleton, buttonVariants } from "@/components/ui";
import { paymentProofUrl, usePayment } from "@/lib/api/payments";
import { toApiError } from "@/lib/api/errors";
import { formatBDT, formatShortDate } from "@/lib/format";
import { InvoiceStatusPill } from "../../invoices/_components/invoice-actions";
import { PaymentDecisionButtons, PaymentDecisionDialog, PaymentStatusPill, type Decision } from "../_components/payment-decision";

const taka = (paisa: number) => formatBDT(paisa / 100);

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
    <Link href="/payments" className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-text-muted no-underline hover:text-primary">
      <ArrowLeft aria-hidden="true" className="size-4" />
      Payments
    </Link>
  );
}

export function PaymentDetailView({ id }: { id: string }) {
  const { data: payment, isPending, isError, error, refetch, isRefetching } = usePayment(id);
  const [decision, setDecision] = useState<Decision | null>(null);

  if (isError) {
    const apiError = toApiError(error);
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <Alert tone="danger" role="alert" title={apiError.status === 404 ? "This payment does not exist" : "The payment couldn't be loaded"}>
          <div className="flex flex-col items-start gap-3">
            <span>{apiError.status === 404 ? "Check the payment number." : apiError.message}</span>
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
      <div role="status" aria-label="Loading payment" className="flex flex-col gap-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const invoice = payment.invoice;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink />

      <PageHeader
        eyebrow={`${payment.methodLabel} payment`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {payment.number}
            <PaymentStatusPill status={payment.status} />
          </span>
        }
        description={`${taka(payment.amount)} sent on ${formatShortDate(payment.paidOn)}${payment.submittedBy ? ` · told by ${payment.submittedBy}` : ""}`}
        actions={<PaymentDecisionButtons payment={payment} size="md" onDecide={setDecision} />}
      />

      {payment.duplicate ? (
        <Alert tone="danger" title="This transaction ID was used by another payment">
          Search the ID on the Payments page before you approve. The same money must not be counted twice.
        </Alert>
      ) : null}

      {payment.status === "rejected" && payment.decisionNote ? (
        <Alert tone="warning" title={`Rejected${payment.decidedBy ? ` by ${payment.decidedBy}` : ""}`}>
          {payment.decisionNote}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        <Card padding="md" className="xl:col-span-2">
          <h2 className="text-base font-extrabold">What the client sent</h2>
          <dl className="flex flex-col gap-2">
            <Row label="Method">{payment.methodLabel}</Row>
            {payment.paidTo ? <Row label="Sent to">{payment.paidTo}</Row> : null}
            <Row label="Transaction ID">
              <span className="font-mono text-base">{payment.transactionId}</span>
            </Row>
            <Row label={payment.method === "bank" ? "From account" : "From number"}>
              <span className="font-mono">{payment.sender}</span>
            </Row>
            <Row label="Amount">{taka(payment.amount)}</Row>
            <Row label="Sent on">{formatShortDate(payment.paidOn)}</Row>
            {payment.note ? (
              <Row label="Client note">
                <span className="font-normal whitespace-pre-line">{payment.note}</span>
              </Row>
            ) : null}
            <Row label="Proof">
              {payment.proof ? (
                <a href={paymentProofUrl(payment.id)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                  <Download aria-hidden="true" className="mr-2 size-4" />
                  {payment.proof.name ?? "Download"}
                </a>
              ) : (
                <span className="font-normal text-text-muted">No file sent</span>
              )}
            </Row>
          </dl>
        </Card>

        <div className="flex flex-col gap-4 md:gap-6">
          {invoice ? (
            <Card padding="md">
              <h2 className="text-base font-extrabold">Invoice</h2>
              <dl className="flex flex-col gap-2">
                <Row label="Number">
                  <Link href={`/invoices/${invoice.id}`} className="hover:text-primary">
                    {invoice.number}
                  </Link>
                </Row>
                <Row label="Status">
                  <InvoiceStatusPill status={invoice.status} />
                </Row>
                <Row label="Total">{taka(invoice.total)}</Row>
                <Row label="Paid so far">{taka(invoice.amountPaid)}</Row>
                <Row label="Still due">{taka(invoice.balance)}</Row>
                <Row label="Client">
                  <Link href={`/clients/${payment.client.accountId}`} className="hover:text-primary">
                    {payment.client.accountName ?? "-"}
                  </Link>
                </Row>
              </dl>
            </Card>
          ) : null}

          {payment.status !== "pending" ? (
            <Card padding="md">
              <h2 className="text-base font-extrabold">Decision</h2>
              <dl className="flex flex-col gap-2">
                <Row label="Result">
                  <PaymentStatusPill status={payment.status} />
                </Row>
                {payment.approvedAmount !== null ? <Row label="Approved amount">{taka(payment.approvedAmount)}</Row> : null}
                {payment.decidedBy ? <Row label="By">{payment.decidedBy}</Row> : null}
                {payment.decidedAt ? <Row label="On">{formatShortDate(payment.decidedAt.slice(0, 10))}</Row> : null}
                {payment.status === "approved" && payment.decisionNote ? <Row label="Note">{payment.decisionNote}</Row> : null}
              </dl>
            </Card>
          ) : null}
        </div>
      </div>

      {decision ? <PaymentDecisionDialog payment={payment} decision={decision} onClose={() => setDecision(null)} /> : null}
    </div>
  );
}
