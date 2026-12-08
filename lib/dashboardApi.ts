import { apiRequest } from "./http";
import type { DashboardOverview, DeliveryList, OrderRouteMap } from "@/types/dashboard";

/** The signed-in person's dashboard for their active role. */
export function getDashboardOverview(): Promise<DashboardOverview> {
  return apiRequest(`/api/dashboard/overview`);
}

/** Orders on a confirmed route this person follows (Track deliveries). */
export function listDeliveries(q?: string): Promise<DeliveryList> {
  const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  return apiRequest(`/api/dashboard/deliveries${qs}`);
}

/** One order's chosen routes for its own page, in any status. */
export function getOrderRouteMap(orderId: number): Promise<OrderRouteMap> {
  return apiRequest(`/api/dashboard/deliveries/${orderId}`);
}
