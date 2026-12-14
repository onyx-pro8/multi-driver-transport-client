import { apiRequest } from "./http";
import type { PaymentType } from "@/types/mdtms";
import type {
  BuyerProblem,
  EarningsGroup,
  EarningsReport,
  OrderPayment,
  PaymentOptions,
  PaymentStatus,
} from "@/types/payment";

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

export function getPaymentOptions(): Promise<PaymentOptions> {
  return apiRequest("/api/payments/options", { cacheOptions: { ttlMs: 60_000 } });
}

/** Draft: Review Payment. */
export function getOrderPayment(orderId: number): Promise<OrderPayment> {
  return apiRequest(`/api/payments/orders/${orderId}`);
}

export function changePaymentType(orderId: number, paymentType: PaymentType): Promise<OrderPayment> {
  return apiRequest(`/api/payments/orders/${orderId}/type`, {
    method: "PATCH",
    body: JSON.stringify({ payment_type: paymentType }),
  });
}

export function recordPaymentStatus(orderId: number, status: PaymentStatus, note?: string): Promise<OrderPayment> {
  return apiRequest(`/api/payments/orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, note: note?.trim() || undefined }),
  });
}

/** The address of Stripe's payment page, or `paid` when the order turned out to be paid already. */
export function payByCard(orderId: number): Promise<{ url: string } | { paid: true }> {
  return post(`/api/payments/orders/${orderId}/card`);
}

/** Asks Stripe whether the buyer has paid, instead of waiting for its message. */
export function checkCardPayment(orderId: number): Promise<OrderPayment> {
  return post(`/api/payments/orders/${orderId}/card/check`);
}

/** The last driver, or the seller of a pick-up order, closes the order with the buyer's code. */
export function enterDeliveryCode(orderId: number, code: string): Promise<{ delivered: true }> {
  return post(`/api/payments/orders/${orderId}/code`, { code });
}

export function makeNewDeliveryCode(orderId: number): Promise<OrderPayment> {
  return post(`/api/payments/orders/${orderId}/code/new`);
}

export function reportProblem(orderId: number, problem: BuyerProblem, note: string): Promise<OrderPayment> {
  return post(`/api/payments/orders/${orderId}/problem`, { problem, note });
}

export function getEarnings(query: { from?: string; to?: string; group?: EarningsGroup }): Promise<EarningsReport> {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.group) params.set("group", query.group);
  const qs = params.toString();
  return apiRequest(`/api/payments/earnings${qs ? `?${qs}` : ""}`);
}
