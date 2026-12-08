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

/** The buyer or seller may still cancel without the System Admin. */
export function canCancelOrder(
  order: Pick<Order, "tracking_status" | "route_selection_status" | "shipping_method">,
): boolean {
  if (order.shipping_method === "pickup" && order.tracking_status === "PICKUP_AVAILABLE") return true;
  return (
    ["AWAITING_CONNECT", "CONFIRMED", "ROUTES_IN_PROGRESS", "ROUTES_READY"].includes(order.tracking_status) &&
    order.route_selection_status !== "confirmed"
  );
}
