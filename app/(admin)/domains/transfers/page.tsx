import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { TransfersView } from "./transfers-view";

export const metadata: Metadata = { title: "Domain transfers" };

export default function DomainTransfersPage() {
  return (
    <RequirePermission permission="domains.view">
      <TransfersView />
    </RequirePermission>
  );
}
