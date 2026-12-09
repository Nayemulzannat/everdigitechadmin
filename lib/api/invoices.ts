import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResource } from "@/types/api";
import type { Invoice, InvoicesIndexResponse, InvoicesPage, InvoicesParams, InvoiceStatus, NewInvoice } from "@/types/invoices";
import { ADMIN_PREFIX, api } from "./client";

export type * from "@/types/invoices";

export const INVOICE_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  unpaid: "Unpaid",
  overdue: "Overdue",
  paid: "Paid",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const invoiceKeys = {
  all: ["invoices"] as const,
  list: (params: InvoicesParams) => [...invoiceKeys.all, "list", params] as const,
  detail: (id: string) => [...invoiceKeys.all, "detail", id] as const,
};

/** GET /api/admin/invoices?status=&search=&account_id=&page= */
export async function getInvoices(params: InvoicesParams): Promise<InvoicesPage> {
  const res = (
    await api.get<InvoicesIndexResponse>(`${ADMIN_PREFIX}/invoices`, {
      params: {
        page: params.page > 1 ? params.page : undefined,
        status: params.status === "all" ? undefined : params.status,
        search: params.search.trim() || undefined,
        account_id: params.accountId || undefined,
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
    balanceDue: res.meta.balanceDue,
  };
}

export function useInvoices(params: InvoicesParams) {
  return useQuery({ queryKey: invoiceKeys.list(params), queryFn: () => getInvoices(params), placeholderData: keepPreviousData });
}

/** GET /api/admin/invoices/{id}: with its lines and notes. */
export async function getInvoice(id: string): Promise<Invoice> {
  return (await api.get<ApiResource<Invoice>>(`${ADMIN_PREFIX}/invoices/${id}`)).data.data;
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: invoiceKeys.detail(id), queryFn: () => getInvoice(id) });
}

/** POST /api/admin/invoices (needs invoices.create). 422 with field errors such as `items.0.amount`. */
export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewInvoice) =>
      (
        await api.post<ApiResource<Invoice>>(`${ADMIN_PREFIX}/invoices`, {
          account_id: Number(input.accountId),
          items: input.items,
          due_on: input.dueOn,
          notes: input.notes,
          draft: input.draft,
        })
      ).data.data,
    onSuccess: (invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(invoice.id), invoice);
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
    },
  });
}

export type InvoiceAction = "issue" | "mark-paid" | "cancel";

/**
 * Issue a draft, mark paid by hand (with an optional note: bKash, bank, cash...) or cancel (needs invoices.edit).
 * 422 `invoice_not_draft`, `invoice_not_payable`, `invoice_not_cancellable` when the status changed meanwhile.
 */
export function useInvoiceAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, note }: { id: string; action: InvoiceAction; note?: string | null }) =>
      (await api.post<ApiResource<Invoice>>(`${ADMIN_PREFIX}/invoices/${id}/${action}`, action === "mark-paid" ? { note: note || null } : undefined)).data.data,
    onSuccess: (invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(invoice.id), invoice);
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}
