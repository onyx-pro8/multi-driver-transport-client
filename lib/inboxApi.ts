import { apiRequest } from "./http";
import type {
  ChangeKind,
  DriverInbox,
  DriverSegmentView,
  InboxExtensionRequest,
  OrderDriverActivity,
  SegmentChange,
} from "@/types/inbox";

/** Driver "Response" inbox: cost requests, extension requests, shipments and transfers. */
export function getDriverInbox(): Promise<DriverInbox> {
  return apiRequest("/api/driver-inbox");
}

export function getDriverSegment(segmentId: number): Promise<DriverSegmentView> {
  return apiRequest(`/api/driver-inbox/segments/${segmentId}`);
}

export function declinePrice(segmentId: number, reason: string): Promise<{ ok: true }> {
  return apiRequest(`/api/driver-inbox/price/${segmentId}/decline`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function askForChange(
  segmentId: number,
  input: { kind: ChangeKind; value: number | string; note?: string }
): Promise<SegmentChange> {
  return apiRequest(`/api/driver-inbox/segments/${segmentId}/changes`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function answerExtension(
  id: number,
  input: { accept: boolean; extra_fee?: number; extra_minutes?: number }
): Promise<InboxExtensionRequest> {
  return apiRequest(`/api/driver-inbox/extensions/${id}/respond`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function markInboxMessageRead(id: number): Promise<{ ok: true }> {
  return apiRequest(`/api/driver-inbox/messages/${id}/read`, { method: "POST" });
}

/** Seller: what drivers said about an order. */
export function getOrderDriverActivity(orderId: number): Promise<OrderDriverActivity> {
  return apiRequest(`/api/driver-inbox/orders/${orderId}/activity`);
}

export function answerChange(changeId: number, approve: boolean): Promise<SegmentChange> {
  return apiRequest(`/api/driver-inbox/changes/${changeId}/respond`, {
    method: "POST",
    body: JSON.stringify({ approve }),
  });
}
