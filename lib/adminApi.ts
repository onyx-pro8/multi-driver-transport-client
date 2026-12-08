import { apiRequest } from "./http";
import type { Order } from "@/types";
import type { UserRole } from "@/types/auth";
import type {
  AdminOrderList,
  AdminOrderPatch,
  AdminOrderView,
  AdminUserDetail,
  AdminUserList,
  AuditEntry,
} from "@/types/admin";

/** System Admin: accounts, orders and the change log. */

function query(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") qs.set(key, String(value));
  }
  const text = qs.toString();
  return text ? `?${text}` : "";
}

export function listAdminUsers(filter: {
  q?: string;
  role?: UserRole;
  status?: "active" | "suspended";
  page?: number;
}): Promise<AdminUserList> {
  return apiRequest(`/api/admin/users${query(filter)}`);
}

export function getAdminUser(id: number): Promise<AdminUserDetail> {
  return apiRequest(`/api/admin/users/${id}`);
}

export function suspendUser(id: number, reason: string): Promise<AdminUserDetail> {
  return apiRequest(`/api/admin/users/${id}/suspend`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function reactivateUser(id: number): Promise<AdminUserDetail> {
  return apiRequest(`/api/admin/users/${id}/reactivate`, { method: "POST", body: JSON.stringify({}) });
}

export function listAdminOrders(filter: { q?: string; view?: AdminOrderView; page?: number }): Promise<AdminOrderList> {
  return apiRequest(`/api/admin/orders${query(filter)}`);
}

export function updateOrderAsAdmin(id: number, patch: AdminOrderPatch): Promise<Order> {
  return apiRequest(`/api/admin/orders/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
}

export function deleteOrderAsAdmin(id: number, reason: string): Promise<Order> {
  return apiRequest(`/api/admin/orders/${id}/delete`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function restoreOrderAsAdmin(id: number): Promise<Order> {
  return apiRequest(`/api/admin/orders/${id}/restore`, { method: "POST", body: JSON.stringify({}) });
}

export function getOrderAdminLog(id: number): Promise<AuditEntry[]> {
  return apiRequest(`/api/admin/orders/${id}/log`);
}

export function getAdminLog(type?: AuditEntry["target_type"], limit = 50): Promise<AuditEntry[]> {
  return apiRequest(`/api/admin/log${query({ type, limit })}`);
}
