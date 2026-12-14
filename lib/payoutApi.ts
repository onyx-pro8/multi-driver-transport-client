import { apiRequest, downloadFile } from "./http";
import { toQuery } from "./mdtmsApi";
import type { PayeeFilter, PayeePage, PayoutState, PayoutView, PersonMoney, WithdrawOffer } from "@/types/payouts";

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

export function getPayoutState(): Promise<PayoutState> {
  return apiRequest("/api/payouts/me", { cacheOptions: { ttlMs: 60_000 } });
}

/** Asks Stripe for the latest state, instead of waiting for its message. */
export function refreshPayoutState(): Promise<PayoutState> {
  return post("/api/payouts/refresh");
}

/** The address of Stripe's registration page. It works once, so ask for a new one each time. */
export function startRegistration(acceptTerms: boolean): Promise<{ url: string }> {
  return post("/api/payouts/register", { accept_terms: acceptTerms });
}

/** The address of the person's own page on Stripe: bank account, details and payouts. */
export function openStripePage(): Promise<{ url: string }> {
  return post("/api/payouts/dashboard");
}

export function getMyMoney(): Promise<PersonMoney> {
  return apiRequest("/api/payouts/money");
}

/** Days as "2026-12-31", both included. */
export function downloadStatement(from: string, to: string): Promise<void> {
  return downloadFile(`/api/payouts/statement${toQuery({ from, to })}`, `mdtms-statement-${from}-to-${to}.csv`);
}

export function getWithdrawOffer(): Promise<WithdrawOffer> {
  return apiRequest("/api/payouts/withdraw");
}

/** False when the code could not be sent to the Safe Zone Patrol app. */
export function sendWithdrawCode(): Promise<{ sent: boolean }> {
  return post("/api/payouts/withdraw/code");
}

export function withdraw(proof: { code: string } | { password: string }): Promise<PayoutView> {
  return post("/api/payouts/withdraw", proof);
}

// ---------------------------------------------------------------------------
// For the System Admin
// ---------------------------------------------------------------------------

export function listPayees(query: { q?: string; show?: PayeeFilter; page?: number }): Promise<PayeePage> {
  return apiRequest(`/api/payouts/people${toQuery(query)}`);
}

export function setPayoutExempt(userId: number, exempt: boolean, note?: string): Promise<PayoutState> {
  return apiRequest(`/api/payouts/people/${userId}/exempt`, {
    method: "PATCH",
    body: JSON.stringify({ exempt, note: note?.trim() || undefined }),
  });
}
