import type { PaymentType } from "./mdtms";
import type { PaymentMode } from "./payouts";

/**
 * Draft: Review Payment. Card payments inside MDTMS record themselves; every
 * other type is arranged between the buyer and the seller, and only recorded.
 */
export type PaymentStatus = "unpaid" | "paid" | "refunded";

/** Whether buyers can pay by card inside MDTMS, and the currency new prices start in. */
export interface PaymentOptions {
  card_payments: boolean;
  currency: string;
  mode: PaymentMode | null;
  default_currency: "CAD" | "USD";
}

export interface BillLine {
  kind: "goods" | "transport" | "storage" | "platform";
  label: string;
  amount: number;
}

/** Money that goes back to the buyer's card. */
export interface OrderRefund {
  id: number;
  amount: number;
  reason: string | null;
  status: "on_its_way" | "done" | "failed";
  /** What happened when the bank did not take it. */
  note: string | null;
  created_at: string;
}

/** The card side of an order that is paid inside MDTMS. */
export interface CardPayment {
  mode: PaymentMode;
  state: "waiting" | "due" | "paid" | "refunded" | "closed";
  /** Why it cannot be paid yet, in words for the buyer. */
  note: string | null;
  /** The whole bill; the seller sees their own part. Before the route is known, only the goods. */
  lines: BillLine[];
  /** Null while it is not known, and for the seller. */
  total: number | null;
  paid_at: string | null;
  refunds: OrderRefund[];
  /** Only the buyer sees it, from the payment until the delivery. */
  delivery_code: string | null;
  /** For the buyer: why they cannot report a problem now, or null when they can. */
  report_blocked: string | null;
}

/** What a driver must know about a delivery that is paid by card. */
export interface DriverCard {
  /** Why the goods stay where they are for now; null once the buyer has paid. */
  waiting: string | null;
  /** This driver has the goods on the last leg: the buyer's code closes the order. */
  enter_code: boolean;
}

export type BuyerProblem = "not_received" | "missing" | "damaged" | "wrong" | "other";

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
  /** Null when the order is not paid by card inside MDTMS. */
  card: CardPayment | null;
  /** `card`: paid inside MDTMS. */
  type_options: { value: PaymentType; label: string; card: boolean }[];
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
