import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { ServersView } from "./servers-view";

export const metadata: Metadata = { title: "Servers" };

export default function ServersPage() {
  return (
    <RequirePermission permission="servers.view">
      <ServersView />
    </RequirePermission>
  );
}
