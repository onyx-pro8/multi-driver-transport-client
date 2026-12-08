import type { UserRole } from "@/types/auth";
import type { NotificationType } from "@/types";

export function notificationHref(
  notification: { order_id: number | null; type: NotificationType; link?: string | null },
  role: UserRole | undefined
): string | null {
  if (notification.link && notification.link.startsWith("/")) return notification.link;
  // Drivers answer price and route requests in their Response inbox.
  if (notification.type === "confirmation_request" && role === "driver") return "/inbox";
  if (notification.type === "quote_request" && role === "driver") return "/inbox";

  if (notification.order_id == null) return null;
  const orderId = notification.order_id;

  if (role === "driver") {
    return `/confirmations/order/${orderId}/tracking`;
  }
  // Buyers follow an order in My purchases; sellers and admins work on it in Process Order.
  if (role === "receiver") return `/purchases/${orderId}`;
  if (role === "sender" || role === "admin") return `/orders/${orderId}`;
  return `/orders?orderId=${orderId}`;
}
