import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResource } from "@/types/api";
import type { Payment, PaymentMethodSettings, PaymentsIndexResponse, PaymentsPage, PaymentsParams, PaymentStatus } from "@/types/payments";
import { ADMIN_PREFIX, api } from "./client";

export type * from "@/types/payments";

export const PAYMENT_LABELS: Record<PaymentStatus, string> = { pending: "To check", approved: "Approved", rejected: "Rejected" };

export const paymentKeys = {
  all: ["payments"] as const,
  list: (params: PaymentsParams) => [...paymentKeys.all, "list", params] as const,
  detail: (id: string) => [...paymentKeys.all, "detail", id] as const,
  pending: () => [...paymentKeys.all, "pending-count"] as const,
  settings: () => ["settings", "payment-methods"] as const,
};

/** GET /api/admin/payments: waiting ones first (oldest first). */
export async function getPayments(params: PaymentsParams): Promise<PaymentsPage> {
  const res = (
    await api.get<PaymentsIndexResponse>(`${ADMIN_PREFIX}/payments`, {
      params: {
        page: params.page > 1 ? params.page : undefined,
        status: params.status === "all" ? undefined : params.status,
        method: params.method || undefined,
        search: params.search.trim() || undefined,
      },
    })
  ).data;

  return {
    items: res.data,
    total: res.meta.total,
    page: res.meta.current_page,
    pageSize: res.meta.per_page,
    pageCount: Math.max(1, res.meta.last_page),
    counts: res.meta.counts,
    pendingAmount: res.meta.pendingAmount,
  };
}

export function usePayments(params: PaymentsParams) {
  return useQuery({ queryKey: paymentKeys.list(params), queryFn: () => getPayments(params), placeholderData: keepPreviousData, refetchInterval: 60_000 });
}

/** The menu badge: payments waiting for a check. */
export function usePendingPaymentsCount(enabled: boolean) {
  return useQuery({
    queryKey: paymentKeys.pending(),
    queryFn: async () => (await api.get<ApiResource<{ pending: number }>>(`${ADMIN_PREFIX}/payments/pending-count`)).data.data.pending,
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export async function getPayment(id: string): Promise<Payment> {
  return (await api.get<ApiResource<Payment>>(`${ADMIN_PREFIX}/payments/${id}`)).data.data;
}

export function usePayment(id: string) {
  return useQuery({ queryKey: paymentKeys.detail(id), queryFn: () => getPayment(id) });
}

/** A plain link: the browser sends the session cookie and downloads the file. */
export function paymentProofUrl(id: string) {
  return `${process.env.NEXT_PUBLIC_API_URL ?? ""}${ADMIN_PREFIX}/payments/${id}/proof`;
}

export type PaymentDecision = { id: string; decision: "approve"; amount: number | null; note: string | null } | { id: string; decision: "reject"; reason: string };

/**
 * Approve (optionally with the amount that really arrived, paisa) or reject with a reason the client sees.
 * Needs payments.approve. 422 `payment_not_pending`, `invoice_not_payable`, `amount_exceeds_balance`.
 */
export function useDecidePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PaymentDecision) =>
      (
        await api.post<ApiResource<Payment>>(
          `${ADMIN_PREFIX}/payments/${input.id}/${input.decision}`,
          input.decision === "approve" ? { amount: input.amount, note: input.note } : { reason: input.reason },
        )
      ).data.data,
    onSuccess: (payment) => {
      queryClient.setQueryData(paymentKeys.detail(payment.id), payment);
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
  });
}

/** GET /api/admin/settings/payment-methods. Needs settings.view. */
export function usePaymentMethodSettings() {
  return useQuery({
    queryKey: paymentKeys.settings(),
    queryFn: async () => (await api.get<ApiResource<PaymentMethodSettings>>(`${ADMIN_PREFIX}/settings/payment-methods`)).data.data,
  });
}

/** PUT /api/admin/settings/payment-methods (the three wallets and the whole bank list; a bank left out is removed). Needs settings.edit. 422 when a method that is on lacks its details. */
export function useUpdatePaymentMethodSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PaymentMethodSettings) => {
      // `label` is only for display; the API does not take it.
      const strip = (row: object) => Object.fromEntries(Object.entries(row).filter(([field]) => field !== "label"));
      const body = { bkash: strip(input.bkash), nagad: strip(input.nagad), rocket: strip(input.rocket), banks: input.banks.map((b) => ({ ...b, id: b.id || null })) };
      return (await api.put<ApiResource<PaymentMethodSettings>>(`${ADMIN_PREFIX}/settings/payment-methods`, body)).data.data;
    },
    onSuccess: (data) => queryClient.setQueryData(paymentKeys.settings(), data),
  });
}
