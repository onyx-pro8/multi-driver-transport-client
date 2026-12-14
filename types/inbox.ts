/** Driver "Response" inbox (Draft) and the seller's view of driver answers. */

export type ChangeKind = "fee" | "pickup_time" | "pitstop";
export type ChangeStatus = "pending" | "approved" | "declined" | "withdrawn";

export interface SegmentChange {
  id: number;
  order_id: number;
  segment_id: number;
  segment_index: number;
  driver_id: number;
  driver_name: string;
  kind: ChangeKind;
  old_value: unknown;
  new_value: unknown;
  /** Plain words for the change, e.g. "Fee $12.00 → $15.00". */
  summary: string;
  note: string | null;
  status: ChangeStatus;
  created_at: string;
  responded_at: string | null;
}

export interface InboxCostRequest {
  number: string;
  /** price: the driver sets a price. confirm: the seller chose a route with this segment. */
  kind: "price" | "confirm";
  order_id: number;
  route_id: number;
  segment_id: number;
  segment_index: number;
  from_label: string;
  to_label: string;
  product_name: string | null;
  quantity: number | null;
  unit: string | null;
  temperature: string | null;
  delivery_date: string | null;
  delivery_slot: string | null;
  package_weight_lbs: number | null;
  package_dimensions_in: string | null;
  distance_km: number | null;
  proposed_fee: number | null;
  minimum_fee: number | null;
  currency: string;
  sent_at: string;
  expires_at: string | null;
  changes: SegmentChange[];
  status: "open" | "waiting_seller";
}

export interface InboxExtensionRequest {
  id: number;
  number: string;
  order_id: number;
  zone_name: string;
  target_zone_name: string;
  target_driver_name: string;
  side: "before" | "after";
  gap_km: number | null;
  handoff_lat: number | null;
  handoff_lng: number | null;
  extra_fee: number | null;
  extra_minutes: number | null;
  status: "pending" | "accepted" | "declined" | "expired" | "cancelled";
  product_name: string | null;
  delivery_date: string | null;
  delivery_slot: string | null;
  expires_at: string;
  created_at: string;
}

export interface InboxMessage {
  id: number;
  number: string;
  kind: "shipment" | "transfer";
  order_id: number | null;
  route_id: number | null;
  segment_index: number | null;
  title: string;
  body: string;
  data: {
    pickup_at?: string;
    handover_at?: string;
    from_label?: string;
    to_label?: string;
    place?: string;
    fee?: number | null;
    next_driver?: string | null;
    other_driver?: string | null;
    pitstop?: { id: number; name: string; address: string } | null;
    pitstop_name?: string;
    pitstop_address?: string;
    release_code?: string;
    segment_id?: number | null;
    booking_id?: number | null;
    package_number?: string | null;
  };
  read_at: string | null;
  created_at: string;
}

export interface DriverInbox {
  cost_requests: InboxCostRequest[];
  extension_requests: InboxExtensionRequest[];
  shipments: InboxMessage[];
  transfers: InboxMessage[];
  counts: { cost_requests: number; extension_requests: number; shipments: number; transfers: number };
  response_timeout_minutes: number;
}

export interface PitstopOption {
  id: number;
  name: string;
  company_name: string;
  address: string;
  temperature: string;
  distance_km: number | null;
}

export interface DriverSegmentView {
  number: string;
  segment_id: number;
  route_id: number;
  order_id: number;
  segment_index: number;
  segment_count: number;
  from_label: string;
  to_label: string;
  distance_km: number | null;
  time_hours: number | null;
  fee: number | null;
  minimum_fee: number | null;
  currency: string;
  cost_status: string;
  confirmation_status: "pending" | "accepted" | "rejected" | null;
  is_current_selection: boolean;
  expires_at: string | null;
  can_change: boolean;
  order: {
    product_name: string | null;
    quantity: number | null;
    unit: string | null;
    temperature: string | null;
    delivery_date: string | null;
    delivery_slot: string | null;
    package_weight_lbs: number | null;
    package_dimensions_in: string | null;
    tracking_status: string;
  };
  slot_window: { start: string; end: string };
  pickup_at: string | null;
  handover_at: string | null;
  pitstop: { id: number; name: string; address: string } | null;
  pitstop_options: PitstopOption[];
  /** not_started, picked_up or in_transit once the route is confirmed. */
  leg_status: "not_started" | "picked_up" | "in_transit" | null;
  /** Null when the buyer does not pay by card inside MDTMS. */
  card?: import("./payment").DriverCard | null;
  /** The Pit-Stop booked where this driver hands over (giving) or collects (taking). */
  handover_bookings: { giving: DriverHandoverBooking | null; taking: DriverHandoverBooking | null };
  legs: {
    segment_index: number;
    driver_name: string;
    from_label: string;
    to_label: string;
    pickup_at: string;
    handover_at: string;
    is_mine: boolean;
  }[];
  changes: SegmentChange[];
}

export type DeclineKind = "price" | "route" | "timeout";

export interface DeclinedDriver {
  driver_id: number;
  driver_name: string;
  kind: DeclineKind;
  reason: string | null;
}

export interface OrderDriverActivity {
  changes: SegmentChange[];
  declines: (DeclinedDriver & { created_at: string })[];
  extensions: {
    id: number;
    driver_name: string;
    zone_name: string;
    side: "before" | "after";
    status: string;
    extra_fee: number | null;
    extra_minutes: number | null;
    expires_at: string;
    created_at: string;
  }[];
}

export interface ExtensionAsk {
  status: "asked" | "waiting" | "exhausted" | "none";
  request_id: number | null;
  driver_name: string | null;
}

export type BookingStatus = "reserved" | "dropped_off" | "stored" | "released" | "not_needed" | "cancelled";

export interface DriverHandoverBooking {
  id: number;
  status: BookingStatus;
  package_number: string;
  pitstop_name: string;
  pitstop_address: string;
  /** The driver on the other side of the hand-over. */
  other_driver: string;
  expected_at: string | null;
  dropped_at: string | null;
  stored_at: string | null;
  released_at: string | null;
  problem: string | null;
}
