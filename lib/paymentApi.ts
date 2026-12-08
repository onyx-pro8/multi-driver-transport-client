import { apiRequest } from "./http";
import type { PaymentType } from "@/types/mdtms";
import type { EarningsGroup, EarningsReport, OrderPayment, PaymentStatus } from "@/types/payment";

/** Draft: Review Payment (record-only) and earnings. */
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

export function getEarnings(query: { from?: string; to?: string; group?: EarningsGroup }): Promise<EarningsReport> {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.group) params.set("group", query.group);
  const qs = params.toString();
  return apiRequest(`/api/payments/earnings${qs ? `?${qs}` : ""}`);
}
