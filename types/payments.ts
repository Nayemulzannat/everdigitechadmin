import type { PaginatedResource } from "./api";
import type { InvoiceStatus } from "./invoices";

export type PaymentMethod = "bkash" | "nagad" | "rocket" | "bank";
export type PaymentStatus = "pending" | "approved" | "rejected";
export type PaymentFilter = PaymentStatus | "all";
export type PaymentCounts = Record<PaymentFilter, number>;

/** A payment a client sent (bKash, Nagad, Rocket, bank), as /api/admin/payments sends it. Money is paisa. */
export interface Payment {
  id: string;
  /** PAY-2026-000001 */
  number: string;
  method: PaymentMethod;
  methodLabel: string;
  /** Where the money went: "bKash 01711000001 (personal)" or "City Bank, EverDigitech, 1234567890". */
  paidTo: string | null;
  /** What the client says they sent. */
  amount: number;
  /** What staff approved (what really arrived). */
  approvedAmount: number | null;
  /** The mobile number, or the bank account, it came from. */
  sender: string;
  transactionId: string;
  /** "YYYY-MM-DD" */
  paidOn: string;
  /** From the client. */
  note: string | null;
  status: PaymentStatus;
  /** The reason of a rejection (the client sees it), or the staff note of an approval. */
  decisionNote: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  submittedAt: string | null;
  submittedBy: string | null;
  client: { accountId: string; accountName: string | null };
  invoice: { id: string; number: string; status: InvoiceStatus; total: number; amountPaid: number; balance: number } | null;
  proof: { name: string | null; mime: string | null; size: number | null } | null;
  /** Only with one payment: another pending or approved payment uses the same transaction ID. */
  duplicate?: boolean;
}

export interface PaymentsParams {
  page: number;
  status: PaymentFilter;
  search: string;
  method?: PaymentMethod | "";
}

export interface PaymentsPage {
  items: Payment[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: PaymentCounts;
  /** Paisa waiting for a check. */
  pendingAmount: number;
}

export type PaymentsIndexResponse = PaginatedResource<Payment, { counts: PaymentCounts; pendingAmount: number }>;

export type AccountType = "personal" | "agent" | "merchant";

export interface WalletSettings {
  enabled: boolean;
  label: string;
  number: string;
  account_type: AccountType;
  instructions: string;
}

export interface BankSettings {
  /** Empty for a bank added in the form; the API gives it one. Payments keep it. */
  id: string;
  enabled: boolean;
  bank_name: string;
  account_name: string;
  account_number: string;
  branch: string;
  routing_number: string;
  instructions: string;
}

/** GET /api/admin/settings/payment-methods (snake_case fields, as saved). */
export interface PaymentMethodSettings {
  bkash: WalletSettings;
  nagad: WalletSettings;
  rocket: WalletSettings;
  /** Up to 10 bank accounts. */
  banks: BankSettings[];
}
