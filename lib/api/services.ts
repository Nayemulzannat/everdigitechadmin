import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResource } from "@/types/api";
import type { BillingRules, PendingAction, Server, ServerInput, Service, ServicesIndexResponse, ServicesPage, ServicesParams, ServiceStatus } from "@/types/services";
import { ADMIN_PREFIX, api } from "./client";

export type * from "@/types/services";

export const SERVICE_LABELS: Record<ServiceStatus, string> = {
  pending: "Pending",
  active: "Active",
  suspended: "Suspended",
  cancelled: "Cancelled",
  terminated: "Terminated",
};

/** What staff must do on the panel by hand. */
export const ACTION_LABELS: Record<PendingAction, string> = {
  create: "Set it up on the panel",
  suspend: "Suspend it on the panel",
  unsuspend: "Unsuspend it on the panel",
  terminate: "Remove it from the panel",
};

export const serviceKeys = {
  all: ["services"] as const,
  list: (params: ServicesParams) => [...serviceKeys.all, "list", params] as const,
  detail: (id: string) => [...serviceKeys.all, "detail", id] as const,
  todo: () => [...serviceKeys.all, "todo-count"] as const,
  servers: () => ["servers"] as const,
  rules: () => ["settings", "billing-rules"] as const,
};

/** GET /api/admin/services: things to do first, then by next due date. */
export async function getServices(params: ServicesParams): Promise<ServicesPage> {
  const res = (
    await api.get<ServicesIndexResponse>(`${ADMIN_PREFIX}/services`, {
      params: {
        page: params.page > 1 ? params.page : undefined,
        status: params.status === "all" ? undefined : params.status,
        search: params.search.trim() || undefined,
        server_id: params.serverId || undefined,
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
  };
}

export function useServices(params: ServicesParams) {
  return useQuery({ queryKey: serviceKeys.list(params), queryFn: () => getServices(params), placeholderData: keepPreviousData });
}

/** The menu badge: services waiting for a panel step done by hand. */
export function useServicesTodoCount(enabled: boolean) {
  return useQuery({
    queryKey: serviceKeys.todo(),
    queryFn: async () => (await api.get<ApiResource<{ count: number }>>(`${ADMIN_PREFIX}/services/todo-count`)).data.data.count,
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useService(id: string) {
  return useQuery({ queryKey: serviceKeys.detail(id), queryFn: async () => (await api.get<ApiResource<Service>>(`${ADMIN_PREFIX}/services/${id}`)).data.data });
}

export type ServiceAction =
  | { action: "activate"; body: { next_due_on?: string; server_id?: string; username?: string; domain?: string; dedicated_ip?: string; login_url?: string; message?: string } }
  | { action: "suspend"; body: { reason: string } }
  | { action: "unsuspend" }
  | { action: "cancel"; body: { reason?: string } }
  | { action: "terminate"; body: { reason?: string } }
  | { action: "action-done" };

/** POST /api/admin/services/{id}/{action}. 422 codes: service_not_pending, service_not_active, service_not_suspended, service_ended, nothing_to_do. */
export function useServiceAction(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ServiceAction) =>
      (await api.post<ApiResource<Service>>(`${ADMIN_PREFIX}/services/${id}/${input.action}`, "body" in input ? input.body : {})).data.data,
    onSuccess: (service) => {
      queryClient.setQueryData(serviceKeys.detail(id), service);
      void queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
  });
}

/** PUT /api/admin/services/{id}: only the fields sent change. amount is paisa. */
export function useUpdateService(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<{ domain: string | null; server_id: string | null; username: string | null; dedicated_ip: string | null; login_url: string | null; amount: number; cycle: string; next_due_on: string | null; notes: string | null }>) =>
      (await api.put<ApiResource<Service>>(`${ADMIN_PREFIX}/services/${id}`, body)).data.data,
    onSuccess: (service) => {
      queryClient.setQueryData(serviceKeys.detail(id), service);
      void queryClient.invalidateQueries({ queryKey: serviceKeys.all });
    },
  });
}

/** POST /api/admin/services/{id}/invoice: the next renewal invoice now. 422 service_not_billable, already_invoiced. */
export function useInvoiceServiceNow(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post<ApiResource<{ invoiceId: string; number: string; service: Service }>>(`${ADMIN_PREFIX}/services/${id}/invoice`)).data.data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
  });
}

// ---- Servers

export function useServers(enabled = true) {
  return useQuery({ queryKey: serviceKeys.servers(), queryFn: async () => (await api.get<ApiResource<Server[]>>(`${ADMIN_PREFIX}/servers`)).data.data, enabled });
}

export function useSaveServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id?: string; body: ServerInput }) =>
      id
        ? (await api.put<ApiResource<Server>>(`${ADMIN_PREFIX}/servers/${id}`, body)).data.data
        : (await api.post<ApiResource<Server>>(`${ADMIN_PREFIX}/servers`, body)).data.data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: serviceKeys.servers() }),
  });
}

/** 422 server_in_use when services use it. */
export function useDeleteServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${ADMIN_PREFIX}/servers/${id}`);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: serviceKeys.servers() }),
  });
}

// ---- Billing rules (Settings)

export function useBillingRules() {
  return useQuery({ queryKey: serviceKeys.rules(), queryFn: async () => (await api.get<ApiResource<BillingRules>>(`${ADMIN_PREFIX}/settings/billing-rules`)).data.data });
}

export function useUpdateBillingRules() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: BillingRules) => (await api.put<ApiResource<BillingRules>>(`${ADMIN_PREFIX}/settings/billing-rules`, body)).data.data,
    onSuccess: (data) => queryClient.setQueryData(serviceKeys.rules(), data),
  });
}
