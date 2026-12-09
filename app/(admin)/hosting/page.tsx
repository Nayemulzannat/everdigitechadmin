import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { HostingView } from "./hosting-view";

export const metadata: Metadata = { title: "Hosting services" };

export default function HostingPage() {
  return (
    <RequirePermission permission="services.view">
      <HostingView />
    </RequirePermission>
  );
}
