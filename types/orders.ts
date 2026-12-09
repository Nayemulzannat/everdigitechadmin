import type { PaginatedResource } from "./api";

export type OrderStatus = "pending" | "active" | "cancelled" | "fraud";
export type OrderFilter = OrderStatus | "all";
export type OrderCounts = Record<OrderFilter, number>;

/** One line of an order. Money is whole paisa. */
export interface OrderItem {
  id: string;
  /** "product" for a plan, "domain_transfer" for a transfer in. */
  type: string;
  productName: string;
  groupName: string;
  cycle: string;
  cycleLabel: string;
  domain: string | null;
  price: number;
  setupFee: number;
  tax: number;
  total: number;
}

/** An order as GET /api/admin/orders sends it. `items` only comes with one order (GET /orders/{id}). Money is paisa. */
export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  client: { accountId: string; accountName: string | null; placedBy: { name: string; email: string } | null };
  subtotal: number;
  tax: number;
  total: number;
  taxLabel: string;
  taxRate: number;
  notes: string | null;
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionReason: string | null;
  items?: OrderItem[];
  invoice?: { id: string; number: string; status: string } | null;
}

export interface OrdersParams {
  page: number;
  status: OrderFilter;
  search: string;
}

export interface OrdersPage {
  items: Order[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: OrderCounts;
}

export type OrdersIndexResponse = PaginatedResource<Order, { counts: OrderCounts }>;
