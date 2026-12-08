import type { AuditEntry } from "@/types/admin";
import type { UserRole } from "@/types/auth";
import type { TrackingStatus } from "@/types";
import type { ProductCategory } from "@/types/mdtms";
import type { PitstopBooking } from "@/types/pitstopBooking";

/** Track deliveries (Draft WP2). */
export type DeliveryStage = "scheduled" | "on_the_way" | "delivered";
export type LegState = "waiting" | "carrying" | "done";
export type StopKind = "pickup" | "handover" | "pitstop" | "dropoff";

export interface DeliveryStop {
  kind: StopKind;
  label: string;
  lat: number | null;
  lng: number | null;
}

export interface DeliveryLeg {
  index: number;
  driver_id: number;
  driver_name: string;
  state: LegState;
  /** How this leg travels: the map follows roads, sea lanes or a flight arc. */
  mode?: "land" | "air" | "sea";
}

export interface TrackedDelivery {
  order_id: number;
  package_number: string;
  title: string;
  /** The listing's cover photo, when the order came from a listing that has one. */
  image_url: string | null;
  category: ProductCategory | null;
  tracking_status: TrackingStatus;
  stage: DeliveryStage;
  stage_label: string;
  progress: number;
  from_label: string;
  to_label: string;
  seller_name: string;
  buyer_name: string;
  weight_lbs: number | null;
  packages: number;
  delivery_date: string | null;
  delivery_slot: string | null;
  delivered_at: string | null;
  stops: DeliveryStop[];
  legs: DeliveryLeg[];
  current_leg: number | null;
  current_stop: number | null;
}

export interface DeliveryList {
  items: TrackedDelivery[];
  counts: Record<DeliveryStage, number>;
}

/** One dashboard per role. */
export interface DashTile {
  key: string;
  label: string;
  value: number | null;
  format: "count" | "money" | "rating";
  hint: string;
  href: string | null;
}

export interface DashTask {
  key: string;
  title: string;
  detail: string;
  count: number;
  href: string;
  tone: "action" | "info" | "warning";
}

export interface DashOrderRow {
  order_id: number;
  title: string;
  image_url: string | null;
  category: ProductCategory | null;
  who: string;
  tracking_status: TrackingStatus;
  shipping_method: string;
  amount: number | null;
  date: string;
  href: string;
}

export interface DashPipelineStep {
  key: string;
  label: string;
  count: number;
  href: string;
}

export interface DashboardOverview {
  role: UserRole;
  currency: string;
  tiles: DashTile[];
  tasks: DashTask[];
  recent: DashOrderRow[];
  packages: PitstopBooking[];
  pipeline: DashPipelineStep[];
  changes: AuditEntry[];
}
