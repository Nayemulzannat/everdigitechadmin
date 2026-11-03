import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResource } from "@/types/api";
import type { DomainTransfer, DomainTransfersIndexResponse, DomainTransfersPage, DomainTransfersParams, DomainTransferStatus } from "@/types/domain-transfers";
import { ADMIN_PREFIX, api } from "./client";

export type * from "@/types/domain-transfers";

export const DOMAIN_TRANSFER_LABELS: Record<DomainTransferStatus, string> = {
  pending: "Pending",
  submitted: "Sent",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const transferKeys = {
  all: ["domain-transfers"] as const,
  list: (params: DomainTransfersParams) => [...transferKeys.all, "list", params] as const,
};

/** GET /api/admin/domain-transfers?status=&search=&page= */
export async function getDomainTransfers(params: DomainTransfersParams): Promise<DomainTransfersPage> {
  const res = (
    await api.get<DomainTransfersIndexResponse>(`${ADMIN_PREFIX}/domain-transfers`, {
      params: { page: params.page > 1 ? params.page : undefined, status: params.status === "all" ? undefined : params.status, search: params.search.trim() || undefined },
    })
  ).data;

  return { items: res.data, total: res.meta.total, page: res.meta.current_page, pageSize: res.meta.per_page, pageCount: Math.max(1, res.meta.last_page), counts: res.meta.counts };
}

export function useDomainTransfers(params: DomainTransfersParams) {
  return useQuery({ queryKey: transferKeys.list(params), queryFn: () => getDomainTransfers(params), placeholderData: keepPreviousData });
}

/** GET /api/admin/domain-transfers/{id}/auth-code: needs domains.dns, and every look is logged. null once the transfer ended. */
export async function getAuthCode(id: string): Promise<string | null> {
  return (await api.get<ApiResource<{ authCode: string | null }>>(`${ADMIN_PREFIX}/domain-transfers/${id}/auth-code`)).data.data.authCode;
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: transferKeys.all });
}

async function act(id: string, action: string, body?: Record<string, unknown>): Promise<DomainTransfer> {
  return (await api.post<ApiResource<DomainTransfer>>(`${ADMIN_PREFIX}/domain-transfers/${id}/${action}`, body)).data.data;
}

/** Sent at the registrar. The API refuses (422 invoice_not_paid) until the invoice is paid. */
export function useSubmitTransfer() {
  return useMutation({ mutationFn: (id: string) => act(id, "submit"), onSuccess: useRefresh() });
}

/** The domain arrived. `expiresOn` is YYYY-MM-DD, or null for a year from today. */
export function useCompleteTransfer() {
  return useMutation({ mutationFn: ({ id, expiresOn }: { id: string; expiresOn: string | null }) => act(id, "complete", { expires_on: expiresOn }), onSuccess: useRefresh() });
}

export function useFailTransfer() {
  return useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => act(id, "fail", { reason }), onSuccess: useRefresh() });
}

export function useCancelTransfer() {
  return useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string | null }) => act(id, "cancel", { reason }), onSuccess: useRefresh() });
}
