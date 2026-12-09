import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { BillingRulesView } from "./billing-rules-view";
import { PaymentMethodsView } from "./payment-methods-view";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <RequirePermission permission="settings.view">
      <div className="flex flex-col gap-8 md:gap-10">
        <PaymentMethodsView />
        <BillingRulesView />
      </div>
    </RequirePermission>
  );
}
