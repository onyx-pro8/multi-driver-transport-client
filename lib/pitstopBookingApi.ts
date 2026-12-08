import { apiRequest } from "./http";
import type { BookingStatus, PitstopBooking, ProblemKind, ProviderBookingSummary } from "@/types/pitstopBooking";

/** Pit-Stop hand-over: the provider's packages, drop-off, check-in, release and problems. */
export function getMyBookings(scope: "active" | "all" = "active"): Promise<{ items: PitstopBooking[]; summary: ProviderBookingSummary }> {
  return apiRequest(`/api/pitstop-bookings/mine${scope === "all" ? "?scope=all" : ""}`);
}

export function listAllBookings(status?: BookingStatus): Promise<PitstopBooking[]> {
  return apiRequest(`/api/pitstop-bookings${status ? `?status=${status}` : ""}`);
}

export function getOrderBookings(orderId: number): Promise<PitstopBooking[]> {
  return apiRequest(`/api/pitstop-bookings/order/${orderId}`);
}

export function getBooking(id: number): Promise<PitstopBooking> {
  return apiRequest(`/api/pitstop-bookings/${id}`);
}

function post(id: number, action: string, body: unknown = {}): Promise<PitstopBooking> {
  return apiRequest(`/api/pitstop-bookings/${id}/${action}`, { method: "POST", body: JSON.stringify(body) });
}

export const dropOffPackage = (id: number, input: { condition: "good" | "damaged"; note?: string }) => post(id, "drop-off", input);

export const checkInPackage = (
  id: number,
  input: { package_number: string; condition: "good" | "damaged"; compartment?: string; temperature_ok?: boolean }
) => post(id, "check-in", input);

export const releasePackage = (id: number, code: string) => post(id, "release", { code });

export const sendNewCode = (id: number) => post(id, "new-code");

export const reportBookingProblem = (id: number, input: { kind: ProblemKind; note?: string }) => post(id, "problem", input);

export const resolveBookingProblem = (id: number, note?: string) => post(id, "resolve", { note });
