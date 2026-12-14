/** Registration for payouts, what people earn from card payments, and the way to their bank. */

/** "test": nothing moves real money. */
export type PaymentMode = "test" | "live";
export type PayeeRole = "sender" | "driver" | "pitstop";
export type RegistrationStatus = "none" | "incomplete" | "in_review" | "active" | "restricted" | "closed";

export interface BankAccount {
  name: string;
  last4: string;
}

export interface PayoutState {
  /** Stripe is set up on the server. */
  available: boolean;
  mode: PaymentMode | null;
  /** This account earns money through MDTMS. */
  applies: boolean;
  in_menu: boolean;
  /** Sellers, drivers and Pit-Stop providers must register. */
  required: boolean;
  /** Cannot take MDTMS work until registered. */
  blocked: boolean;
  exempt: boolean;
  /** Register before this moment; null when there is no rule, or nothing left to do. */
  deadline: string | null;
  status: RegistrationStatus;
  details_submitted: boolean;
  /** How many things Stripe still asks for, and the day it stops payouts without them. */
  due_count: number;
  due_by: string | null;
  bank: BankAccount | null;
  /** Safe Zone Patrol has to be connected first. */
  needs_szp: boolean;
  terms_version: string;
  terms_accepted: boolean;
}

export interface MoneyShare {
  id: number;
  order_id: number;
  task_id: string;
  kind: "goods" | "transport" | "storage";
  label: string;
  gross: number;
  deductions: number;
  net: number;
  /** Storage is paid for the hours used, up to this amount. */
  up_to: boolean;
  status: "working" | "waiting" | "on_hold" | "available" | "in_payout" | "paid" | "closed";
  note: string | null;
  available_at: string | null;
  payout_id: number | null;
  created_at: string;
}

export interface PayoutView {
  id: number;
  kind: "weekly" | "withdraw" | "stripe";
  amount: number;
  status: "in_progress" | "on_its_way" | "paid" | "failed" | "canceled";
  note: string | null;
  bank: BankAccount | null;
  reference: string | null;
  /** A day, such as "2026-12-31". */
  arrives_on: string | null;
  created_at: string;
  done_at: string | null;
}

export type Weekday = "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";

/** What the System Admin has set, as far as it matters to the people who are paid. */
export interface PayoutRules {
  weekly_payouts: boolean;
  payout_weekday: Weekday;
  /** By the clock in Toronto. */
  payout_hour: number;
  minimum_payout: number;
  seller_hold_hours: number;
  service_hold_hours: number;
  storage_limit_hours: number;
  report_days: number;
}

export interface PersonMoney {
  mode: PaymentMode | null;
  currency: string;
  balances: {
    pending: number;
    on_hold: number;
    available: number;
    in_payout: number;
    returning: number;
    paid: number;
  };
  /** A day, or null when nothing goes out by itself. */
  next_payout_on: string | null;
  needs_registration: boolean;
  rules: PayoutRules;
  shares: MoneyShare[];
  payouts: PayoutView[];
}

export interface WithdrawOffer {
  amount: number;
  /** Released, but still on its way to the person's Stripe account. */
  arriving: number;
  minimum: number;
  fee: number;
  bank: BankAccount | null;
  /** Why nothing can be withdrawn now; null when it can. */
  reason: string | null;
  szp_linked: boolean;
  /** A code was sent to their app that still works. */
  code_waiting: boolean;
}

// ---------------------------------------------------------------------------
// For the System Admin
// ---------------------------------------------------------------------------

export type PayeeFilter = "all" | "active" | "waiting" | "blocked" | "exempt";

export interface PayeeSummary {
  user_id: number;
  full_name: string;
  email: string;
  roles: PayeeRole[];
  status: RegistrationStatus;
  blocked: boolean;
  exempt: boolean;
  exempt_note: string | null;
  checked_at: string | null;
}

export interface PayeePage {
  items: PayeeSummary[];
  total: number;
  page: number;
  page_size: number;
  counts: Record<PayeeFilter, number>;
}
