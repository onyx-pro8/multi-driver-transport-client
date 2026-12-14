import type { OrderRefund } from "./payment";
import type { PaymentMode, PayoutView, Weekday } from "./payouts";

/** The System Admin's side of card payments: the rules, all the money, and the money of one order. */

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export interface PaymentSettings {
  /** Sellers, drivers and Pit-Stop providers must register for payouts before they can work. */
  payouts_required: boolean;
  payouts_required_since: string | null;
  /** Days people who already had an account get to register. */
  grace_days: number;
  card_payments: boolean;
  /** What MDTMS charges on a card order. Null until that is decided. */
  platform_fee_fixed: number | null;
  platform_fee_percent: number | null;
  seller_hold_hours: number;
  service_hold_hours: number;
  storage_limit_hours: number;
  weekly_payouts: boolean;
  payout_weekday: Weekday;
  minimum_payout: number;
  default_currency: "CAD" | "USD";
  /** The day of the next weekly payouts, null when they are off, and the hour in Toronto. */
  next_payout_on: string | null;
  payout_hour: number;
}

export type PaymentSettingsPatch = Partial<
  Omit<PaymentSettings, "payouts_required_since" | "default_currency" | "next_payout_on" | "payout_hour">
>;

export interface StripeConnection {
  ready: boolean;
  mode: PaymentMode | null;
  /** What has to be fixed before payments can work. */
  problems: string[];
  /** Works, but should be changed. */
  warnings: string[];
  last_event_at: string | null;
  /** What to choose for each of the two webhook endpoints at Stripe. */
  webhook_events: { account: string[]; connect: string[] };
}

export interface CurrencyOverview {
  default_currency: "CAD" | "USD";
  in_use: { currency: string; listings: number; zones: number }[];
  /** Prices in US dollars that the switch would make Canadian. */
  to_switch: { listings: number; zones: number };
}

// ---------------------------------------------------------------------------
// All the money
// ---------------------------------------------------------------------------

export interface AttentionItem {
  title: string;
  text: string;
  link: string;
  since: string;
}

export interface CardOrderRow {
  order_id: number;
  buyer: string;
  seller: string;
  paid: number;
  refunded: number;
  paid_at: string;
  /** Passed on to the people who did the work, and still waiting for that. */
  released: number;
  waiting: number;
  on_hold: boolean;
}

export interface PaymentsOverview {
  mode: PaymentMode | null;
  /** The platform's own balance at Stripe; null when Stripe does not answer. */
  stripe: { available: number; pending: number } | null;
  /** Money in that balance that belongs to others. */
  owed: { people: number; storage: number; refunds: number; total: number };
  /** What may go to the platform's own bank now. */
  free: number | null;
  /** More than zero: Stripe holds less than MDTMS owes. */
  missing: number;
  /** Money in people's own Stripe accounts. */
  with_people: { available: number; in_payout: number; returning: number };
  platform: {
    income: number;
    stripe_fees: number;
    refunds_paid: number;
    disputes_lost: number;
    disputes_open: number;
    result: number;
  };
  attention: AttentionItem[];
  payments: CardOrderRow[];
  payouts: (PayoutView & { person: string })[];
}

// ---------------------------------------------------------------------------
// The money of one order
// ---------------------------------------------------------------------------

export interface ShareMoney {
  id: number;
  kind: "goods" | "transport" | "storage";
  label: string;
  /** `registered`: Stripe can send them money. Otherwise their share waits. */
  payee: { id: number; name: string; registered: boolean };
  /** What the buyer paid for it, and what of that they got back. */
  paid: number;
  given_back: number;
  /** What the person gets, or already got. */
  left: number;
  /** The most that can still be taken from this share. */
  most: number;
  /** "working": the job is not finished. "ready": earned, waits for its release time. */
  status: "working" | "ready" | "releasing" | "released" | "closed";
  release_at: string | null;
  released_at: string | null;
  /** Of a released share: still in the person's Stripe account. MDTMS pays the rest itself. */
  can_take_back: number;
  /** What the form starts with. */
  suggested: number;
}

export interface TakenMoney {
  id: number;
  person: string | null;
  label: string;
  amount: number;
  source: "share" | "transfer" | "platform";
  status: "done" | "taking" | "given_up";
  /** Why Stripe has not given it back yet. */
  problem: string | null;
  reason: string;
  created_at: string;
}

export interface DisputeMoney {
  id: number;
  amount: number;
  reason: string;
  outcome: "won" | "lost" | null;
  answer_by: string | null;
  /** Stripe's number, to find it on Stripe's website. */
  reference: string;
  created_at: string;
}

export interface OrderHold {
  id: number;
  /** One person's share; null when it stops the whole order. */
  allocation_id: number | null;
  kind: "buyer" | "pitstop" | "dispute" | "admin" | "leg";
  reason: string;
  created_by: string | null;
  created_at: string;
  lifted_at: string | null;
  lifted_by: string | null;
  lift_note: string | null;
}

export interface OrderMoney {
  mode: PaymentMode;
  paid: number;
  paid_at: string | null;
  refunded: number;
  stripe_fee: number | null;
  /** What MDTMS still keeps of its own fee, and what it lost on this order. */
  platform: { fee: number; lost: number; suggested: number };
  shares: ShareMoney[];
  /** Where money goes that is taken now: back to the buyer, or to cover what MDTMS lost. */
  target: "buyer" | "loss";
  /** The most that can be decided now. */
  limit: number;
  /** Storage nobody used: the buyer gets it back with the decision, on top of what is taken. */
  unused: number;
  /** Why nothing can be decided now. */
  blocked: string | null;
  waiting_for: "cancelled" | "dispute" | "hold" | null;
  taken: TakenMoney[];
  refunds: OrderRefund[];
  disputes: DisputeMoney[];
  holds: OrderHold[];
}

export interface MoneyDecision {
  /** What is taken from each share; `share_id` null is MDTMS's own fee. */
  lines: { share_id: number | null; amount: number }[];
  reason: string;
  /** Release what is left. */
  release_rest: boolean;
}
