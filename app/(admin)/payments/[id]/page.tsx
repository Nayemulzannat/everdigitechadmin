import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { PaymentDetailView } from "./payment-detail-view";

export const metadata: Metadata = { title: "Payment" };

export default async function PaymentDetailPage({ params }: PageProps<"/payments/[id]">) {
  const { id } = await params;

  return (
    <RequirePermission permission="payments.view">
      <PaymentDetailView id={id} />
    </RequirePermission>
  );
}
