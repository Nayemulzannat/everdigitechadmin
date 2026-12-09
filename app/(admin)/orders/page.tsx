import type { Metadata } from "next";
import { RequirePermission } from "@/components/auth";
import { OrdersView } from "./orders-view";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <RequirePermission permission="orders.view">
      <OrdersView />
    </RequirePermission>
  );
}
