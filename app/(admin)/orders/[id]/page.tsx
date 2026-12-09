import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { OrderDetailView } from "./order-detail-view";

export const metadata: Metadata = { title: "Order" };

export default async function OrderDetailPage({ params }: PageProps<"/orders/[id]">) {
  const { id } = await params;

  return (
    <RequirePermission permission="orders.view">
      <OrderDetailView id={id} />
    </RequirePermission>
  );
}
