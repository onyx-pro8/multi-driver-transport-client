/** Shared types for the MDTMS Draft workflow. */

export type TimeSlot = "morning" | "noon" | "evening" | "anytime";
export type ClockSlot = Exclude<TimeSlot, "anytime">;
export type Temperature = "normal" | "chilled" | "frozen";

export interface SlotHours {
  start: string;
  end: string;
}

export interface MdtmsSettings {
  slot_hours: Record<ClockSlot, SlotHours>;
  storage_base_rates: Record<Temperature, number>;
  response_timeout_minutes: number;
  transfer_notice_minutes: number;
}

export type MdtmsSettingsPatch = {
  slot_hours?: Partial<Record<ClockSlot, SlotHours>>;
  storage_base_rates?: Partial<Record<Temperature, number>>;
  response_timeout_minutes?: number;
  transfer_notice_minutes?: number;
};

export type StorageStatus = "draft" | "pending" | "approved" | "rejected" | "suspended";

export interface StorageInput {
  name?: string;
  company_name?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  length_in?: number | null;
  width_in?: number | null;
  depth_in?: number | null;
  max_weight_lbs?: number | null;
  quantity?: number;
  temperature?: Temperature;
  available_from?: string | null;
  available_until?: string | null;
  time_slots?: TimeSlot[];
  user_rate_per_hour?: number | null;
}

export interface PitStopStorage {
  id: number;
  owner_user_id: number;
  owner_name: string;
  owner_email: string | null;
  name: string;
  company_name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  length_in: number | null;
  width_in: number | null;
  depth_in: number | null;
  max_weight_lbs: number | null;
  quantity: number;
  temperature: Temperature;
  available_from: string | null;
  available_until: string | null;
  time_slots: TimeSlot[];
  user_rate_per_hour: number | null;
  system_rate_override: number | null;
  system_rate_per_hour: number;
  use_system_rate: boolean;
  effective_rate_per_hour: number | null;
  rate_source: "system" | "user";
  status: StorageStatus;
  review_note: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  missing_fields: string[];
  open_now: boolean;
  distance_km?: number;
}

export type StorageCounts = Record<StorageStatus | "total", number>;

export interface StorageSearch {
  lat?: number;
  lng?: number;
  radius_km?: number;
  temperature?: Temperature;
  min_weight_lbs?: number;
  open_now?: boolean;
  slot?: TimeSlot;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Driver companies
// ---------------------------------------------------------------------------

export type MembershipStatus = "invited" | "active";

export interface CompanyMember {
  driver_user_id: number;
  full_name: string;
  email: string;
  phone: string;
  status: MembershipStatus;
  invited_at: string;
  joined_at: string | null;
  zone_count: number;
  active_jobs: number;
}

export interface CompanyMembership {
  company_user_id: number;
  company_name: string;
  owner_name: string;
  status: MembershipStatus;
  invited_at: string;
  joined_at: string | null;
}

export interface CompanyJob {
  order_id: number;
  tracking_status: string;
  segment_id: number;
  segment_index: number;
  driver_user_id: number;
  driver_name: string;
  final_cost: number | null;
  currency: string;
  confirmation_status: string | null;
  leg_status: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Seller listings
// ---------------------------------------------------------------------------

export type ProductCategory = "vegetables" | "fruits" | "meat" | "meals" | "miscellaneous";
export type ProductUnit = "kg" | "lb" | "each" | "box" | "meal";
export type ProductStatus = "draft" | "published" | "paused" | "sold_out";
export type DeliveryOption = "mdtms" | "pickup";
export type PaymentType = "pff" | "cod" | "cash" | "online";

export interface ProductImage {
  id: number;
  position: number;
  url: string;
}

export interface ProductInput {
  name?: string;
  description?: string;
  category?: ProductCategory;
  temperature?: Temperature;
  unit?: ProductUnit;
  price?: number | null;
  currency?: string;
  stock_qty?: number;
  min_qty?: number;
  harvest_date?: string | null;
  harvest_slot?: TimeSlot;
  /** The time slots the seller offers; the buyer picks one of them. */
  time_slots?: TimeSlot[];
  pickup_address?: string;
  pickup_lat?: number | null;
  pickup_lng?: number | null;
  delivery_options?: DeliveryOption[];
  payment_methods?: PaymentType[];
  /** Size of one unit, from listings made before the shipping box. */
  unit_length_in?: number | null;
  unit_width_in?: number | null;
  unit_height_in?: number | null;
  /** Weight of one unit in lb. Not asked for lb and kg, which weigh what they say. */
  unit_weight_lbs?: number | null;
  /** The box the seller ships in, in inches, and how many of the unit one box holds. */
  box_length_in?: number | null;
  box_width_in?: number | null;
  box_height_in?: number | null;
  box_capacity?: number | null;
}

/** What a buyer can choose right now. */
export interface ProductOffer {
  delivery_options: DeliveryOption[];
  payment_methods: PaymentType[];
  /** The seller still has to register for payouts, so this is less than the listing says. */
  limited: boolean;
  /** "Online" means paying by card inside MDTMS. Otherwise seller and buyer arrange it themselves. */
  card: boolean;
}

export interface Product extends Required<Omit<ProductInput, "currency">> {
  id: number;
  seller_user_id: number;
  seller_name: string;
  seller_company: string;
  seller_on_szp: boolean;
  currency: string;
  /** Missing only from a server that is older than this page. */
  offer?: ProductOffer;
  status: ProductStatus;
  published_at: string | null;
  last_broadcast_at: string | null;
  last_broadcast_count: number | null;
  last_broadcast_note: string | null;
  removed: boolean;
  images: ProductImage[];
  image_url: string | null;
  missing_fields: string[];
  order_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProductPreview {
  id: number;
  name: string;
  description: string;
  category: ProductCategory;
  temperature: Temperature;
  unit: ProductUnit;
  price: number | null;
  currency: string;
  stock_qty: number;
  status: ProductStatus;
  seller_name: string;
  harvest_date: string | null;
  harvest_slot: TimeSlot;
  time_slots: TimeSlot[];
  images: ProductImage[];
  image_url: string | null;
  available: boolean;
}

export type ProductCounts = Record<ProductStatus | "total", number>;

export interface BroadcastResult {
  product: Product;
  delivered_count: number;
  note: string | null;
}
