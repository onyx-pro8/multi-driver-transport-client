import type { ProductCategory, Temperature } from "./mdtms";
import type { BookingStatus } from "./inbox";

export type { BookingStatus };

/** Provider colours: green = stored, yellow = waiting or to check in, red = problem. */
export type BookingTone = "incoming" | "action" | "stored" | "waiting" | "problem" | "done";
export type ProblemKind = "capacity" | "temperature" | "damaged" | "late" | "other";

export interface CustodyEvent {
  id: number;
  event: string;
  actor_name: string | null;
  note: string | null;
  created_at: string;
}

/** A Pit-Stop booked for one hand-over of a confirmed route. */
export interface PitstopBooking {
  id: number;
  order_id: number;
  route_id: number;
  handover_index: number;
  package_number: string;
  status: BookingStatus;
  tone: BookingTone;
  label: string;
  storage: {
    id: number;
    name: string;
    company_name: string;
    address: string;
    temperature: Temperature;
    owner_user_id: number;
  };
  from_driver: { id: number; name: string };
  to_driver: { id: number; name: string };
  order: {
    product_name: string | null;
    temperature: string | null;
    quantity: number | null;
    unit: string | null;
    image_url: string | null;
    category: ProductCategory | null;
  };
  expected_at: string | null;
  dropped_at: string | null;
  drop_condition: string | null;
  drop_note: string | null;
  stored_at: string | null;
  compartment: string | null;
  check_in_condition: string | null;
  released_at: string | null;
  rate_per_hour: number | null;
  hours_billed: number | null;
  fee: number | null;
  /** While stored: the fee if released now. */
  fee_so_far: number | null;
  problem: string | null;
  problem_note: string | null;
  code_locked: boolean;
  events?: CustodyEvent[];
}

export interface ProviderBookingSummary {
  incoming: number;
  to_check_in: number;
  stored: number;
  waiting: number;
  problems: number;
  released: number;
  earned: number;
}
