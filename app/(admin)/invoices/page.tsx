import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { InvoicesView } from "./invoices-view";

export const metadata: Metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return (
    <RequirePermission permission="invoices.view">
      <InvoicesView />
    </RequirePermission>
  );
}
