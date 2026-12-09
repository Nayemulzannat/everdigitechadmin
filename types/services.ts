import type { PaginatedResource } from "./api";
import type { InvoiceStatus } from "./invoices";

export type ServiceStatus = "pending" | "active" | "suspended" | "cancelled" | "terminated";
export type ServiceFilter = ServiceStatus | "all" | "todo" | "cancel_requested";
export type ServiceCounts = Record<ServiceFilter, number>;
/** A panel step staff must still do by hand (until the panel API is connected). */
export type PendingAction = "create" | "suspend" | "unsuspend" | "terminate";
export type ServerPanel = "cpanel" | "virtualizor" | "manual";

export interface ServiceEvent {
  type: string;
  by: string | null;
  properties: Record<string, unknown> | null;
  createdAt: string;
}

export interface ServiceInvoice {
  id: string;
  number: string;
  status: InvoiceStatus;
  total: number;
  balance: number;
  dueOn: string | null;
  /** False for the order's first invoice. */
  isRenewal: boolean;
}

/** A hosting account, server or other plan, as /api/admin/services sends it. Money is paisa, before tax. */
export interface Service {
  id: string;
  /** SRV-000123 */
  number: string;
  account: { id: string; name: string | null };
  orderId: string | null;
  productId: string | null;
  productName: string;
  groupName: string | null;
  type: string;
  domain: string | null;
  cycle: string;
  cycleLabel: string;
  amount: number;
  status: ServiceStatus;
  server: { id: string; name: string; hostname: string | null; panel: ServerPanel } | null;
  username: string | null;
  dedicatedIp: string | null;
  /** The service's own sign-in link (overrides the server's). */
  loginUrl: string | null;
  /** What the client gets: loginUrl, or the server's panel link. */
  panelUrl: string | null;
  activatedOn: string | null;
  nextDueOn: string | null;
  lastInvoicedDueOn: string | null;
  suspendedAt: string | null;
  suspendReason: string | null;
  suspendedForOverdue: boolean;
  cancelRequest: { type: "end_of_period" | "immediate"; reason: string | null; requestedAt: string | null } | null;
  cancelledAt: string | null;
  terminatedAt: string | null;
  pendingAction: PendingAction | null;
  notes: string | null;
  createdAt: string | null;
  /** Only on the detail. */
  events?: ServiceEvent[];
  invoices?: ServiceInvoice[];
}

export interface ServicesParams {
  page: number;
  status: ServiceFilter;
  search: string;
  serverId?: string;
  accountId?: string;
}

export interface ServicesPage {
  items: Service[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: ServiceCounts;
}

export type ServicesIndexResponse = PaginatedResource<Service, { counts: ServiceCounts }>;

export interface Server {
  id: string;
  name: string;
  panel: ServerPanel;
  panelLabel: string;
  hostname: string | null;
  ip: string | null;
  panelUrl: string | null;
  nameservers: string[];
  maxAccounts: number | null;
  apiUsername: string | null;
  hasApiToken: boolean;
  isActive: boolean;
  notes: string | null;
  /** Pending, active and suspended services on it. */
  servicesCount: number;
}

/** The body of POST/PUT /api/admin/servers (snake_case). An empty api_token keeps the saved one. */
export interface ServerInput {
  name: string;
  panel: ServerPanel;
  hostname: string | null;
  ip: string | null;
  panel_url: string | null;
  nameservers: string[];
  max_accounts: number | null;
  api_username: string | null;
  api_token?: string;
  remove_api_token?: boolean;
  is_active: boolean;
  notes: string | null;
}

/** Settings > Billing automation (snake_case, as saved). */
export interface BillingRules {
  invoice_days_before: number;
  reminder_days_before: number[];
  overdue_reminder_days: number[];
  auto_suspend: boolean;
  suspend_after_days: number;
  auto_terminate: boolean;
  terminate_after_days: number;
}
