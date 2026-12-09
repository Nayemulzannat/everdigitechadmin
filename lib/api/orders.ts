import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResource } from "@/types/api";
import type { Order, OrdersIndexResponse, OrdersPage, OrdersParams, OrderStatus } from "@/types/orders";
import { ADMIN_PREFIX, api } from "./client";
import { invoiceKeys } from "./invoices";

export type * from "@/types/orders";

export const ORDER_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  active: "Active",
  cancelled: "Cancelled",
  fraud: "Fraud",
};

export const orderKeys = {
  all: ["orders"] as const,
  list: (params: OrdersParams) => [...orderKeys.all, "list", params] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

/** GET /api/admin/orders?status=&search=&page= */
export async function getOrders(params: OrdersParams): Promise<OrdersPage> {
  const res = (
    await api.get<OrdersIndexResponse>(`${ADMIN_PREFIX}/orders`, {
      params: { page: params.page > 1 ? params.page : undefined, status: params.status === "all" ? undefined : params.status, search: params.search.trim() || undefined },
    })
  ).data;

  return { items: res.data, total: res.meta.total, page: res.meta.current_page, pageSize: res.meta.per_page, pageCount: Math.max(1, res.meta.last_page), counts: res.meta.counts };
}

export function useOrders(params: OrdersParams) {
  return useQuery({ queryKey: orderKeys.list(params), queryFn: () => getOrders(params), placeholderData: keepPreviousData });
}

/**
 * How many orders wait for a decision, for the sidebar badge. Shares the cache of the "Pending" tab, so accepting or
 * cancelling an order updates it at once; otherwise it refreshes every minute.
 */
export function usePendingOrdersCount(enabled: boolean) {
  const params: OrdersParams = { page: 1, status: "pending", search: "" };
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: () => getOrders(params),
    select: (page) => page.counts.pending,
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** GET /api/admin/orders/{id}: with its lines and invoice. */
export async function getOrder(id: string): Promise<Order> {
  return (await api.get<ApiResource<Order>>(`${ADMIN_PREFIX}/orders/${id}`)).data.data;
}

export function useOrder(id: string) {
  return useQuery({ queryKey: orderKeys.detail(id), queryFn: () => getOrder(id) });
}

export type OrderDecision = "approve" | "cancel" | "fraud";

/**
 * Accept, cancel or mark fraud (needs orders.approve). Cancel and fraud also cancel the order's open invoice, so the
 * invoice lists are refreshed too. 422 `order_not_pending` when someone already decided.
 */
export function useDecideOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, decision, reason }: { id: string; decision: OrderDecision; reason?: string | null }) =>
      (await api.post<ApiResource<Order>>(`${ADMIN_PREFIX}/orders/${id}/${decision}`, decision === "approve" ? undefined : { reason: reason || null })).data.data,
    onSuccess: (order) => {
      queryClient.setQueryData(orderKeys.detail(order.id), order);
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
    },
  });
}
