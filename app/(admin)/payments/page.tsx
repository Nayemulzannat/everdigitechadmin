import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { PaymentsView } from "./payments-view";

export const metadata: Metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <RequirePermission permission="payments.view">
      <PaymentsView />
    </RequirePermission>
  );
}
