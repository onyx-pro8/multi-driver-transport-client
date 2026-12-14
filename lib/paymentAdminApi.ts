import { apiRequest } from "./http";
import type {
  CurrencyOverview,
  MoneyDecision,
  OrderMoney,
  PaymentSettings,
  PaymentSettingsPatch,
  PaymentsOverview,
  StripeConnection,
} from "@/types/paymentAdmin";

/** System Admin: the rules for card payments and payouts, all the money, and the money of one order. */

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function getPaymentSettings(): Promise<PaymentSettings> {
  return apiRequest("/api/payment-settings");
}

export function updatePaymentSettings(patch: PaymentSettingsPatch): Promise<PaymentSettings> {
  return apiRequest("/api/payment-settings", { method: "PATCH", body: JSON.stringify(patch) });
}

/** Asks Stripe about the account this server uses. */
export function checkStripeConnection(): Promise<StripeConnection> {
  return apiRequest("/api/payment-settings/connection");
}

export function getCurrencyOverview(): Promise<CurrencyOverview> {
  return apiRequest("/api/payment-settings/currency");
}

/** Every price in US dollars becomes Canadian dollars, with the same number. */
export function switchToCanadianDollars(): Promise<CurrencyOverview> {
  return post("/api/payment-settings/currency");
}

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

export function getPaymentsOverview(): Promise<PaymentsOverview> {
  return apiRequest("/api/payments/overview");
}

/** Null when the order was not paid by card. */
export function getOrderMoney(orderId: number): Promise<OrderMoney | null> {
  return apiRequest(`/api/payments/orders/${orderId}/money`);
}

export function decideMoney(orderId: number, decision: MoneyDecision): Promise<OrderMoney> {
  return post(`/api/payments/orders/${orderId}/decide`, decision);
}

/** Stops the money of an order until the hold is lifted. */
export function holdMoney(orderId: number, reason: string): Promise<OrderMoney> {
  return post(`/api/payments/orders/${orderId}/hold`, { reason });
}

export function liftHold(holdId: number, note: string): Promise<OrderMoney> {
  return post(`/api/payments/holds/${holdId}/lift`, { note });
}

/** Money Stripe does not give back yet: the person keeps it, and MDTMS pays. */
export function letThemKeep(takenId: number): Promise<OrderMoney> {
  return post(`/api/payments/deductions/${takenId}/keep`);
}

/** The buyer's bank sent a refund back, and the buyer was paid another way. */
export function refundPaidOtherwise(refundId: number, how: string): Promise<OrderMoney> {
  return post(`/api/payments/refunds/${refundId}/paid`, { how });
}
