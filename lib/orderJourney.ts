import { waitsForCard } from "@/lib/trackingActions";
import type { Order } from "@/types";

/**
 * A short, buyer-friendly journey for an order (Draft: Tracking), with a
 * progress percentage for the list bars. Pick-up orders have three steps.
 */
export interface JourneyStep {
  key: string;
  label: string;
  state: "done" | "current" | "upcoming";
}

export interface OrderJourney {
  steps: JourneyStep[];
  percent: number;
  closed: "cancelled" | "rejected" | null;
}

type JourneyOrder = Pick<Order, "tracking_status" | "shipping_method" | "route_selection_status" | "pickup_ready_at">;

function deliveryStepIndex(order: JourneyOrder): number {
  switch (order.tracking_status) {
    case "AWAITING_CONNECT":
      return 0;
    case "CONFIRMED":
    case "ROUTES_IN_PROGRESS":
      return order.route_selection_status === "confirmed" ? (order.pickup_ready_at ? 3 : 2) : 1;
    case "ROUTES_READY":
      return 2;
    case "PICKUP_AVAILABLE":
      return 3;
    case "PICKED_UP":
    case "IN_TRANSIT":
    case "PAYMENT_DELIVERED":
      return 4;
    case "DELIVERED":
      return 5;
    default:
      return 0;
  }
}

export function orderJourney(order: JourneyOrder): OrderJourney {
  const pickup = order.shipping_method === "pickup";
  const labels = pickup
    ? ["Order sent", "Seller accepted", "Ready to collect", "Collected"]
    : ["Order sent", "Seller accepted", "Drivers confirmed", "Ready for pickup", "On the way", "Delivered"];
  const index = pickup ? pickupStepIndex(order) : deliveryStepIndex(order);
  return buildJourney(order, labels, index);
}

function pickupStepIndex(order: JourneyOrder): number {
  switch (order.tracking_status) {
    case "AWAITING_CONNECT":
      return 0;
    case "PICKUP_AVAILABLE":
      return 2;
    case "DELIVERED":
      return 3;
    default:
      return 1;
  }
}

function buildJourney(order: JourneyOrder, labels: string[], index: number): OrderJourney {
  const closed =
    order.tracking_status === "CANCELLED" ? "cancelled" : order.tracking_status === "REJECTED" ? "rejected" : null;
  const finished = order.tracking_status === "DELIVERED";
  const steps = labels.map((label, i) => ({
    key: label,
    label,
    state: (finished || i < index ? "done" : i === index && !closed ? "current" : i === 0 ? "done" : "upcoming") as JourneyStep["state"],
  }));
  const percent = closed ? 0 : Math.round((index / (labels.length - 1)) * 100);
  return { steps, percent, closed };
}

/** Where the seller is in Process Order: accept, find and choose a route, drivers confirm, pickup ready. */
export type SellerStage =
  | "accept"
  | "route"
  | "drivers"
  | "pickup_ready"
  | "collection"
  | "moving"
  | "done"
  | "closed";

export function sellerStage(order: JourneyOrder): SellerStage {
  const ts = order.tracking_status;
  if (ts === "CANCELLED" || ts === "REJECTED") return "closed";
  if (ts === "DELIVERED") return "done";
  if (ts === "AWAITING_CONNECT") return "accept";
  if (order.shipping_method === "pickup") return "collection";
  if (["PICKUP_AVAILABLE", "PICKED_UP", "IN_TRANSIT", "PAYMENT_DELIVERED"].includes(ts)) return "moving";
  const selection = order.route_selection_status;
  if (selection === "confirmed") return "pickup_ready";
  if (selection === "pending" || selection === "partially_confirmed") return "drivers";
  return "route";
}

/** The seller's steps for a delivery order (Draft: Process Order). */
export function sellerJourney(order: JourneyOrder): OrderJourney {
  if (order.shipping_method === "pickup") return orderJourney(order);
  const labels = ["Order received", "Find a route", "Drivers confirm", "Pickup ready", "On the way", "Delivered"];
  const index: Record<SellerStage, number> = {
    accept: 0,
    route: 1,
    drivers: 2,
    pickup_ready: 3,
    collection: 1,
    moving: 4,
    done: 5,
    closed: 0,
  };
  return buildJourney(order, labels, index[sellerStage(order)]);
}

/** Orders still moving (not delivered, cancelled or rejected). */
export function isOpenOrder(order: Pick<Order, "tracking_status">): boolean {
  return !["DELIVERED", "CANCELLED", "REJECTED"].includes(order.tracking_status);
}

/** Why this person cannot cancel an open order, and whom to ask; null when they can. The server has the same rules. */
export function cancelBlockedReason(
  order: Pick<Order, "tracking_status" | "route_selection_status" | "shipping_method" | "card_payment" | "payment_status">,
  who: "buyer" | "seller" | "admin",
): string | null {
  if (who === "admin") return null;
  const pickup = order.shipping_method === "pickup";
  const early =
    ["AWAITING_CONNECT", "CONFIRMED", "ROUTES_IN_PROGRESS", "ROUTES_READY"].includes(order.tracking_status) ||
    (pickup && order.tracking_status === "PICKUP_AVAILABLE");
  const paid = order.card_payment && order.payment_status === "paid";
  if (paid && !early && order.tracking_status !== "PICKUP_AVAILABLE") {
    return "The goods are on their way. To cancel now, contact the System Admin.";
  }
  if (paid && !pickup) {
    return who === "buyer"
      ? "You have paid for this order. To cancel now, contact the System Admin: the money then goes back to your card."
      : "The buyer has paid. To cancel now, contact the System Admin: the money then goes back to the buyer's card.";
  }
  if (paid && who === "buyer") {
    return "You have paid for this order. Ask the seller to cancel it: the money then goes back to your card.";
  }
  // While the buyer still has to pay by card nothing leaves, so both sides can step back.
  if (!early || (order.route_selection_status === "confirmed" && !order.card_payment)) {
    return "Every driver has confirmed. To cancel now, contact the System Admin.";
  }
  return null;
}

/** What the buyer is asked before they close an order. That cannot be taken back, and with a card it releases the payment. */
export function receivedQuestion(order: Pick<Order, "card_payment">): string {
  return order.card_payment
    ? "Do you have your goods? Your payment is then passed on to the people who earned it."
    : "Do you have your goods? This closes the order.";
}

/** Why the seller keeps the goods of an order paid by card for now; null when they can go. */
export function cardWaitReason(order: Pick<Order, "card_payment" | "payment_status">): string | null {
  if (!waitsForCard(order)) return null;
  return order.payment_status === "refunded"
    ? "The payment went back to the buyer, so the goods stay with you."
    : "The buyer has been asked to pay by card. Keep the goods until then: MDTMS tells you when the payment is in.";
}
