import type { PaginatedResource } from "./api";

export type DomainTransferStatus = "pending" | "submitted" | "completed" | "failed" | "cancelled";
export type DomainTransferFilter = DomainTransferStatus | "all";
export type DomainTransferCounts = Record<DomainTransferFilter, number>;

/** One transfer in, as GET /api/admin/domain-transfers sends it. The transfer code is never here: see `useAuthCode`. */
export interface DomainTransfer {
  id: string;
  domain: string;
  extension: string;
  status: DomainTransferStatus;
  failureReason: string | null;
  /** False once the transfer has ended: the code was wiped. */
  hasAuthCode: boolean;
  client: { accountId: string; accountName: string | null; requestedBy: { name: string; email: string } | null };
  order: { id: string; number: string; status: string } | null;
  /** `total` is in paisa. */
  invoice: { id: string; number: string; status: string; total: number; dueOn: string } | null;
  handledBy: string | null;
  createdAt: string;
  submittedAt: string | null;
  completedAt: string | null;
}

export interface DomainTransfersParams {
  page: number;
  status: DomainTransferFilter;
  search: string;
}

export interface DomainTransfersPage {
  items: DomainTransfer[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: DomainTransferCounts;
}

export type DomainTransfersIndexResponse = PaginatedResource<DomainTransfer, { counts: DomainTransferCounts }>;
