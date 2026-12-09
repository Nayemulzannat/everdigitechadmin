import type { PaginatedResource } from "./api";
import type { Payment } from "./payments";

export type InvoiceStatus = "draft" | "unpaid" | "overdue" | "paid" | "cancelled" | "refunded";
export type InvoiceFilter = InvoiceStatus | "all";
export type InvoiceCounts = Record<InvoiceFilter, number>;

/** One line of an invoice. Money is whole paisa. */
export interface InvoiceLine {
  id: string;
  description: string;
  amount: number;
  tax: number;
  total: number;
}

/** An invoice as GET /api/admin/invoices sends it. `items` and `notes` only come with one invoice. Money is paisa. */
export interface Invoice {
  id: string;
  number: string;
  status: InvoiceStatus;
  client: { accountId: string; accountName: string | null };
  /** Only with one invoice; null for an invoice written by staff. */
  orderNumber: string | null;
  /** "YYYY-MM-DD" */
  issuedOn: string;
  /** "YYYY-MM-DD" */
  dueOn: string;
  subtotal: number;
  tax: number;
  total: number;
  /** Covered by approved payments (or all of it when marked paid by hand). */
  amountPaid: number;
  /** Still owed. */
  balance: number;
  taxLabel: string;
  taxRate: number;
  paidAt: string | null;
  paidNote: string | null;
  /** The staff member who wrote it by hand (only with one invoice). */
  createdBy: string | null;
  notes?: string | null;
  items?: InvoiceLine[];
  /** Only with one invoice: the payments clients sent for it, newest first. */
  payments?: Payment[];
}

export interface InvoicesParams {
  page: number;
  status: InvoiceFilter;
  search: string;
  /** Only this client's invoices. */
  accountId?: string;
}

export interface InvoicesPage {
  items: Invoice[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: InvoiceCounts;
  /** Unpaid and overdue, in paisa. */
  balanceDue: number;
}

export type InvoicesIndexResponse = PaginatedResource<Invoice, { counts: InvoiceCounts; balanceDue: number }>;

/** POST /api/admin/invoices. Amounts are paisa, before tax. */
export interface NewInvoice {
  accountId: string;
  items: { description: string; amount: number }[];
  /** "YYYY-MM-DD", or null for the default due date. */
  dueOn: string | null;
  notes: string | null;
  draft: boolean;
}
