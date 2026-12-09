import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { ServiceDetailView } from "./service-detail-view";

export const metadata: Metadata = { title: "Service" };

export default async function ServiceDetailPage({ params }: PageProps<"/hosting/[id]">) {
  const { id } = await params;

  return (
    <RequirePermission permission="services.view">
      <ServiceDetailView id={id} />
    </RequirePermission>
  );
}
