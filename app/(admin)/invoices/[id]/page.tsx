import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { InvoiceDetailView } from "./invoice-detail-view";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoiceDetailPage({ params }: PageProps<"/invoices/[id]">) {
  const { id } = await params;

  return (
    <RequirePermission permission="invoices.view">
      <InvoiceDetailView id={id} />
    </RequirePermission>
  );
}
