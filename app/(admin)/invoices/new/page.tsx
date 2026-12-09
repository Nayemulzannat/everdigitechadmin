import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { NewInvoiceView } from "./new-invoice-view";

export const metadata: Metadata = { title: "New invoice" };

/** /invoices/new, or /invoices/new?account={id} to start with that client chosen (from the client page). */
export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  const { account } = await searchParams;

  return (
    <RequirePermission permission="invoices.create">
      <NewInvoiceView accountId={typeof account === "string" ? account : null} />
    </RequirePermission>
  );
}
