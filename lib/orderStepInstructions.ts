import {
  canMarkDelivered,
  canMarkPickReady,
  canReceiverMarkPickReadyForPff,
  canReceiverNotifyPaymentPickedUp,
  canSenderMarkGoodsReadyForPff,
  waitsForCard,
} from "@/lib/trackingActions";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import type { TrackingStatus } from "@/types";

export type OrderInstructionRole = "receiver" | "sender" | "driver" | "admin";

export type WorkflowStepId =
  | "awaiting_connect"
  | "select_route"
  | "transporter_confirm"
  | "confirmed"
  | "pick_ready"
  | "picked_up"
  | "in_transit"
  | "payment_delivered"
  | "goods_ready"
  | "delivered"
  | "rejected";

export interface OrderLikeForInstructions {
  tracking_status: TrackingStatus | string;
  payment_method?: string | null;
  /** The buyer pays by card inside MDTMS. */
  card_payment?: boolean;
  payment_status?: string | null;
  route_selection_status?: string | null;
  selected_route_id?: number | null;
  selected_route_label?: string | null;
  pickup_ready_at?: string | null;
  goods_ready_at?: string | null;
  payment_pickup_notified_at?: string | null;
  payment_route_selection_status?: string | null;
  goods_route_selection_status?: string | null;
  payment_selected_route_id?: number | null;
  goods_selected_route_id?: number | null;
  receiver_name?: string | null;
  sender_name?: string | null;
}

export interface StepInstructionDetail {
  id: WorkflowStepId;
  label: string;
  /** Detailed description when browsing a step on the tracking stepper. */
  explanations: string[];
}

export interface OrderStepGuidance {
  currentStepId: WorkflowStepId;
  stepLabel: string;
  /** Plain-language description of where the order is now. */
  currentStatus: string;
  /** Plain-language description of what should happen next, and where. */
  nextStatus: string;
  /**
   * Urgency callout for the signed-in user — shown in red when they must act.
   * Null when no action is required from them right now.
   */
  waitingForYou: string | null;
}

const STEP_DETAILS: Record<WorkflowStepId, StepInstructionDetail> = {
  awaiting_connect: {
    id: "awaiting_connect",
    label: "Awaiting connect",
    explanations: [
      "The buyer created this shipment request.",
      "The seller must review and accept it before any routes can be built.",
      "Drivers are not involved until the order is accepted.",
    ],
  },
  select_route: {
    id: "select_route",
    label: "Select preferred route",
    explanations: [
      "The seller has accepted the order.",
      "Available multi-driver routes and costs can be compared on the Routes page.",
      "For PFF (advanced payment), a payment route and a goods route are chosen separately.",
    ],
  },
  transporter_confirm: {
    id: "transporter_confirm",
    label: "Driver confirmation",
    explanations: [
      "A preferred route has been selected.",
      "Each driver on that route must accept their segment.",
      "Delivery tracking does not start until every segment is accepted.",
    ],
  },
  confirmed: {
    id: "confirmed",
    label: "Route confirmed",
    explanations: [
      "All drivers accepted the selected route.",
      "The package is not moving yet — someone must send a pickup request first.",
      "On standard orders the seller marks pick ready; on PFF the buyer marks payment pickup available.",
    ],
  },
  pick_ready: {
    id: "pick_ready",
    label: "Pick ready",
    explanations: [
      "Pickup is available, so drivers may collect the package.",
      "The first driver on the route should mark their segment as picked up.",
      "Progress continues on the Tracking page as each segment updates.",
    ],
  },
  picked_up: {
    id: "picked_up",
    label: "Picked up",
    explanations: [
      "The first driver collected the package (or payment package on PFF).",
      "Later drivers mark their leg in transit as the chain continues.",
      "Follow handoffs on the Tracking page map.",
    ],
  },
  in_transit: {
    id: "in_transit",
    label: "In transit",
    explanations: [
      "The shipment is moving through the multi-driver chain.",
      "Each segment hands off to the next covering zone.",
      "When it arrives, the buyer confirms delivery on the Orders page.",
    ],
  },
  payment_delivered: {
    id: "payment_delivered",
    label: "Payment delivered",
    explanations: [
      "Payment reached the producer (seller) on the PFF payment route.",
      "The seller must mark goods ready before the return goods route can start.",
      "Goods drivers wait until goods are marked ready.",
    ],
  },
  goods_ready: {
    id: "goods_ready",
    label: "Goods ready",
    explanations: [
      "The producer marked the goods package ready for return pickup.",
      "Goods-route drivers can now pick up and deliver to the buyer.",
    ],
  },
  delivered: {
    id: "delivered",
    label: "Delivered",
    explanations: [
      "Shipment completed — the package was received by the buyer.",
      "No further delivery actions are required.",
    ],
  },
  rejected: {
    id: "rejected",
    label: "Rejected",
    explanations: [
      "The seller rejected this shipment request.",
      "Routes and delivery tracking do not apply to rejected orders.",
    ],
  },
};

export function getStepInstructionDetail(stepId: WorkflowStepId): StepInstructionDetail {
  return STEP_DETAILS[stepId];
}

function normalizeRole(role: OrderInstructionRole | string | undefined): OrderInstructionRole {
  if (role === "receiver" || role === "sender" || role === "driver" || role === "admin") {
    return role;
  }
  return "receiver";
}

function partyName(name: string | null | undefined, fallback: string): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : fallback;
}

function isRouteFullyConfirmed(order: OrderLikeForInstructions, isPff: boolean): boolean {
  if (isPff) {
    return (
      order.payment_route_selection_status === "confirmed" &&
      order.goods_route_selection_status === "confirmed"
    );
  }
  return order.route_selection_status === "confirmed";
}

function isRouteSelectionRejected(order: OrderLikeForInstructions, isPff: boolean): boolean {
  if (isPff) {
    const paymentRejected = order.payment_route_selection_status === "rejected";
    const goodsRejected = order.goods_route_selection_status === "rejected";
    // Either leg rejected means that leg must be reselected before confirmation can continue.
    return paymentRejected || goodsRejected;
  }
  return order.route_selection_status === "rejected";
}

function hasAnyRouteSelected(order: OrderLikeForInstructions, isPff: boolean): boolean {
  if (isPff) {
    return Boolean(
      order.payment_selected_route_id || order.goods_selected_route_id || order.selected_route_id
    );
  }
  return Boolean(order.selected_route_id);
}

function deriveCurrentStepId(order: OrderLikeForInstructions, isPff: boolean): WorkflowStepId {
  const status = order.tracking_status;

  if (status === "REJECTED" || status === "CANCELLED") return "rejected";
  if (status === "AWAITING_CONNECT") return "awaiting_connect";
  if (status === "DELIVERED") return "delivered";

  if (status === "PAYMENT_DELIVERED") {
    return order.goods_ready_at ? "goods_ready" : "payment_delivered";
  }

  if (status === "IN_TRANSIT") return "in_transit";
  if (status === "PICKED_UP") return "picked_up";
  if (status === "PICKUP_AVAILABLE") return "pick_ready";

  const routeConfirmed = isRouteFullyConfirmed(order, isPff);
  if (routeConfirmed) {
    if (!order.pickup_ready_at) return "confirmed";
    return "pick_ready";
  }

  // After a transporter rejects a route, send sender/receiver back to route selection
  // instead of leaving them stuck on transporter confirmation.
  if (isRouteSelectionRejected(order, isPff)) {
    return "select_route";
  }

  if (hasAnyRouteSelected(order, isPff) || status === "ROUTES_IN_PROGRESS") {
    return "transporter_confirm";
  }

  if (status === "ROUTES_READY") {
    return order.pickup_ready_at ? "pick_ready" : "confirmed";
  }

  if (status === "CONFIRMED") {
    return "select_route";
  }

  return "select_route";
}

function actionOrder(order: OrderLikeForInstructions) {
  return {
    ...order,
    tracking_status: String(order.tracking_status),
    payment_method: order.payment_method ?? undefined,
  };
}

function buildCurrentAndNext(
  order: OrderLikeForInstructions,
  role: OrderInstructionRole,
  isPff: boolean,
  stepId: WorkflowStepId
): Pick<OrderStepGuidance, "currentStatus" | "nextStatus" | "waitingForYou"> {
  const receiver = partyName(order.receiver_name, "Buyer");
  const sender = partyName(order.sender_name, "Seller");
  const gates = actionOrder(order);
  const r = role === "admin" ? null : role;

  switch (stepId) {
    case "rejected":
      return {
        currentStatus: `The seller (${sender}) rejected this shipment request from ${receiver}. No delivery will run for this order.`,
        nextStatus:
          "No next step. The buyer can create a new shipment request on the Orders page if needed.",
        waitingForYou: null,
      };

    case "awaiting_connect":
      return {
        currentStatus: `The buyer (${receiver}) created the order and is waiting for the seller to accept it.`,
        nextStatus: `The seller (${sender}) should review and accept the ${receiver} order on the Orders page. Until it is accepted, routes cannot be compared or selected.`,
        waitingForYou:
          r === "sender" || role === "admin"
            ? "Waiting for you to review and accept this order"
            : null,
      };

    case "select_route":
      if (isPff) {
        const paymentRejected = order.payment_route_selection_status === "rejected";
        const goodsRejected = order.goods_route_selection_status === "rejected";
        if (paymentRejected || goodsRejected) {
          return {
            currentStatus: `A driver rejected ${
              paymentRejected && goodsRejected
                ? "the payment and goods routes"
                : paymentRejected
                  ? "the payment route"
                  : "the goods route"
            } for this PFF shipment.`,
            nextStatus: `${
              paymentRejected
                ? `${receiver} should reselect the payment route`
                : ""
            }${paymentRejected && goodsRejected ? ", and " : ""}${
              goodsRejected
                ? `${sender} should reselect the goods route`
                : ""
            } on the Routes page.`,
            waitingForYou:
              (paymentRejected && (r === "receiver" || role === "admin")) ||
              (goodsRejected && (r === "sender" || role === "admin"))
                ? "Waiting for you to reselect the rejected route on the Routes page"
                : null,
          };
        }
        return {
          currentStatus: `The seller (${sender}) accepted the order. This is a PFF (advanced payment) shipment, so payment and goods routes still need to be chosen.`,
          nextStatus: `${receiver} should select the payment route, and ${sender} should select the goods route, on the Routes page. Delivery cannot start until both routes are chosen and confirmed.`,
          waitingForYou:
            r === "receiver" || role === "admin"
              ? "Waiting for you to select the payment route on the Routes page"
              : r === "sender"
                ? "Waiting for you to select the goods route on the Routes page"
                : null,
        };
      }
      if (order.route_selection_status === "rejected") {
        return {
          currentStatus: `A driver rejected the selected route for ${receiver}'s order.`,
          nextStatus: `The seller (${sender}) should open the Routes page and select a different route (or reselect the same one) so drivers can be asked again.`,
          waitingForYou:
            r === "sender" || role === "admin"
              ? "Waiting for you to reselect a route on the Routes page"
              : null,
        };
      }
      return {
        currentStatus: `The seller (${sender}) accepted the order from ${receiver}. No preferred route has been selected yet.`,
        nextStatus: `The seller (${sender}) should open the Routes page, compare route costs, and select the goods route for this order.`,
        waitingForYou:
          r === "sender" || role === "admin"
            ? "Waiting for you to select the goods route on the Routes page"
            : null,
      };

    case "transporter_confirm": {
      const routeHint = order.selected_route_label?.trim()
        ? ` (“${order.selected_route_label.trim()}”)`
        : "";
      return {
        currentStatus: `A preferred route${routeHint} was selected for ${receiver}'s order. Driver confirmation is still required on one or more segments.`,
        nextStatus:
          "Each driver on the selected route should open Confirmations (or My shipments) and accept their segment. After every segment is accepted, the route becomes fully confirmed.",
        waitingForYou:
          r === "driver" ? "Waiting for you to confirm your segment" : null,
      };
    }

    case "confirmed":
      if (isPff) {
        return {
          currentStatus: `Both payment and goods routes are confirmed for ${receiver}'s PFF order. Pickup has not been requested yet.`,
          nextStatus: `The buyer (${receiver}) should mark payment pickup available on the Orders page (or Tracking page) so payment-route drivers can collect the payment package.`,
          waitingForYou:
            canReceiverMarkPickReadyForPff(gates) && (r === "receiver" || role === "admin")
              ? "Waiting for you to send payment pickup request"
              : null,
        };
      }
      if (waitsForCard(order)) {
        return {
          currentStatus: `All drivers confirmed the route for ${receiver}'s order. The package stays with ${sender} until the card payment is in.`,
          nextStatus: `The buyer (${receiver}) should pay by card on the order page. After that the seller marks “Pick ready”.`,
          waitingForYou: r === "receiver" ? "Waiting for you to pay by card" : null,
        };
      }
      return {
        currentStatus: `All drivers confirmed the route for ${receiver}'s order. The package is ready for a pickup request, but pickup has not been sent yet.`,
        nextStatus: `The seller (${sender}) should mark “Pick ready” on the Orders page when the package is available for the first driver to collect.`,
        waitingForYou:
          canMarkPickReady(gates) && (r === "sender" || role === "admin")
            ? "Waiting for you to send pickup request"
            : null,
      };

    case "pick_ready":
      return {
        currentStatus: isPff
          ? `Payment pickup is available for ${receiver}'s order. Drivers on the payment route can collect the payment package.`
          : `Pickup is available for ${receiver}'s order. The first driver can collect the package from ${sender}.`,
        nextStatus:
          "The first driver should update their segment to “Picked up” on Confirmations / My shipments. Later drivers then mark their legs in transit.",
        waitingForYou:
          r === "driver" ? "Waiting for you to update your segment status" : null,
      };

    case "picked_up":
      return {
        currentStatus: isPff
          ? `Payment was picked up and is moving toward ${sender} on the payment route.`
          : `The package was picked up from ${sender} and is moving toward ${receiver}.`,
        nextStatus: isPff
          ? canReceiverNotifyPaymentPickedUp(gates)
            ? `The buyer (${receiver}) should notify the producer that payment was collected (Orders page), then drivers continue until payment is delivered.`
            : "Drivers should keep updating segment status until payment is delivered to the producer."
          : "Drivers should keep updating each segment until the package is in transit to the buyer.",
        waitingForYou:
          canReceiverNotifyPaymentPickedUp(gates) && (r === "receiver" || role === "admin")
            ? "Waiting for you to tell the seller the payment was picked up"
            : r === "driver"
              ? "Waiting for you to update your segment status"
              : null,
      };

    case "in_transit":
      return {
        currentStatus: isPff
          ? `Payment or goods for ${receiver}'s order are in transit on their confirmed routes.`
          : `The package for ${receiver}'s order is in transit through the multi-driver chain.`,
        nextStatus: !canMarkDelivered(gates)
          ? "Continue watching Tracking until the final handoff. The buyer confirms delivery after arrival."
          : order.card_payment
            ? `When the package arrives, the buyer (${receiver}) gives the driver the delivery code from the order page. The code closes the order.`
            : `The buyer (${receiver}) should confirm “Delivered” on the Orders page (or Tracking page) when the package arrives.`,
        waitingForYou:
          canMarkDelivered(gates) && (r === "receiver" || role === "admin")
            ? "Waiting for you to confirm delivery"
            : r === "driver"
              ? "Waiting for you to update your segment status"
              : null,
      };

    case "payment_delivered":
      return {
        currentStatus: `Payment was delivered to the producer (${sender}). Goods for ${receiver} are not ready for return pickup yet.`,
        nextStatus: `The seller (${sender}) should mark “Goods ready” on the Orders page so the goods-route drivers can start the return delivery to ${receiver}.`,
        waitingForYou:
          canSenderMarkGoodsReadyForPff(gates) && (r === "sender" || role === "admin")
            ? "Waiting for you to mark goods ready"
            : null,
      };

    case "goods_ready":
      return {
        currentStatus: `Goods are ready at ${sender}. The goods route can now run toward ${receiver}.`,
        nextStatus:
          "Goods-route drivers should pick up and move the package to the buyer. The buyer confirms delivery when it arrives.",
        waitingForYou:
          r === "driver" ? "Waiting for you to update your segment status" : null,
      };

    case "delivered":
      return {
        currentStatus: `This shipment is complete. The package was delivered to the buyer (${receiver}).`,
        nextStatus: "No next step. You can review history on the Tracking page if needed.",
        waitingForYou: null,
      };
  }
}

/** Role-aware guidance for the order’s current place in the workflow. */
export function getOrderStepGuidance(
  order: OrderLikeForInstructions,
  role: OrderInstructionRole | string | undefined
): OrderStepGuidance {
  const normalizedRole = normalizeRole(role);
  const isPff = isPffPaymentMethod(order.payment_method);
  const currentStepId = deriveCurrentStepId(order, isPff);
  const detail = STEP_DETAILS[currentStepId];
  const { currentStatus, nextStatus, waitingForYou } = buildCurrentAndNext(
    order,
    normalizedRole,
    isPff,
    currentStepId
  );

  return {
    currentStepId,
    stepLabel: detail.label,
    currentStatus,
    nextStatus,
    waitingForYou,
  };
}

/** Guidance for a specific workflow step (used when browsing the tracking stepper). */
export function getStepBrowseGuidance(
  stepId: WorkflowStepId,
  order: OrderLikeForInstructions,
  role: OrderInstructionRole | string | undefined
): Pick<OrderStepGuidance, "currentStatus" | "nextStatus" | "waitingForYou" | "stepLabel"> {
  const normalizedRole = normalizeRole(role);
  const isPff = isPffPaymentMethod(order.payment_method);
  const live = getOrderStepGuidance(order, normalizedRole);

  if (stepId === live.currentStepId) {
    return {
      stepLabel: live.stepLabel,
      currentStatus: live.currentStatus,
      nextStatus: live.nextStatus,
      waitingForYou: live.waitingForYou,
    };
  }

  const detail = STEP_DETAILS[stepId];
  const hypothetical = buildCurrentAndNext(order, normalizedRole, isPff, stepId);

  return {
    stepLabel: detail.label,
    currentStatus: `About this step — ${detail.label}: ${detail.explanations.join(" ")}`,
    nextStatus: hypothetical.nextStatus,
    waitingForYou: null,
  };
}

/** Map delivery-stepper step index / id onto workflow instruction steps. */
export function workflowStepFromDeliveryStep(
  stepKey: string,
  opts: { isPff?: boolean; row?: "payment" | "goods" | "standard" } = {}
): WorkflowStepId {
  if (stepKey === "CONFIRMED" || stepKey === "confirmed") return "confirmed";
  if (stepKey === "pick_ready" || stepKey === "pickup") return "pick_ready";
  if (stepKey === "PICKED_UP" || stepKey === "picked_up") return "picked_up";
  if (stepKey === "IN_TRANSIT" || stepKey === "in_transit") return "in_transit";
  if (stepKey === "payment_delivered") return "payment_delivered";
  if (stepKey === "DELIVERED" || stepKey === "delivered") {
    return opts.row === "payment" ? "payment_delivered" : "delivered";
  }
  return "confirmed";
}
