import type { PaymentType } from "./mdtms";

/** Draft: Review Payment. MDTMS records payments; it never moves money. */
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export interface PaymentEvent {
  id: number;
  kind: "type" | "status";
  old_value: string | null;
  new_value: string;
  note: string | null;
  actor_name: string | null;
  created_at: string;
}

export interface OrderPayment {
  order_id: number;
  payment_type: string;
  payment_type_label: string;
  payment_status: PaymentStatus;
  paid_at: string | null;
  refunded_at: string | null;
  payment_note: string | null;
  goods_total: number | null;
  storage_fee: number;
  currency: string;
  type_options: { value: PaymentType; label: string }[];
  can_change_type: boolean;
  change_blocked_reason: string | null;
  status_options: PaymentStatus[];
  events: PaymentEvent[];
}

export type EarningsGroup = "day" | "week" | "month";
export type EarningsTone = "success" | "waiting" | "danger" | "neutral" | "done" | "transit";

export interface EarningsTotal {
  key: string;
  label: string;
  amount: number;
  count: number;
  hint: string;
  tone: EarningsTone;
}

export interface EarningsPeriod {
  key: string;
  label: string;
  start: string;
  amount: number;
  count: number;
}

export interface EarningsItem {
  id: string;
  order_id: number;
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  status: string;
  tone: EarningsTone;
  counted: boolean;
  breakdown: { label: string; amount: number }[];
}

export interface EarningsReport {
  role: "sender" | "driver" | "pitstop" | "admin";
  heading: string;
  measure: string;
  from: string;
  to: string;
  group: EarningsGroup;
  currency: string;
  totals: EarningsTotal[];
  periods: EarningsPeriod[];
  items: EarningsItem[];
}
