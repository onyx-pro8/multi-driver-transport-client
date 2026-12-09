import type { UserRole } from "@/types/auth";
import type { PitStopStorage, TimeSlot } from "@/types/mdtms";
import type { RatingsBlock } from "@/types/rating";

/** System Admin: accounts, orders and the change log. */

export interface AuditEntry {
  id: number;
  admin_id: number | null;
  admin_name: string | null;
  target_type: "order" | "user" | "settings";
  target_id: number | null;
  action: string;
  summary: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminOrderRow {
  id: number;
  title: string;
  /** The listing's cover photo, when it has one. */
  image_url: string | null;
  /** The listing's category, for a stock photo when there is no cover. */
  category: string | null;
  quantity_text: string | null;
  seller_id: number;
  seller_name: string;
  buyer_id: number;
  buyer_name: string;
  tracking_status: string;
  shipping_method: string;
  payment_method: string;
  payment_status: string;
  goods_total: number | null;
  currency: string;
  delivery_date: string | null;
  delivery_slot: string | null;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
  deleted_at: string | null;
  delete_reason: string | null;
  deleted_by_name: string | null;
}

export type AdminOrderView = "open" | "on_the_road" | "delivered" | "closed" | "deleted" | "all";

export interface AdminOrderList {
  items: AdminOrderRow[];
  total: number;
  page: number;
  page_size: number;
  view_counts: Record<AdminOrderView, number>;
}

export interface AdminUserStats {
  sales: number;
  purchases: number;
  deliveries: number;
  storages: number;
  listings: number;
  zones: number;
  /** Average rating as a driver or Pit-Stop, 1 decimal; null with none. */
  rating: number | null;
  ratings: number;
}

export interface AdminUserSummary {
  id: number;
  full_name: string;
  company_name: string;
  email: string;
  phone: string;
  /** Profile photo address, "" when there is none. */
  avatar_url: string;
  roles: UserRole[];
  active_role: UserRole;
  is_active: boolean;
  suspended_at: string | null;
  suspend_reason: string | null;
  szp_linked: boolean;
  created_at: string;
  stats: AdminUserStats;
}

export interface AdminUserList {
  items: AdminUserSummary[];
  total: number;
  page: number;
  page_size: number;
  role_counts: Record<"all" | UserRole, number>;
}

export interface AdminDriverJob {
  order_id: number;
  segment_id: number;
  segment_index: number;
  segment_count: number;
  title: string;
  seller_name: string;
  buyer_name: string;
  leg_status: string;
  order_status: string;
  amount: number;
  currency: string;
  date: string;
}

export interface AdminDriverTab {
  company: { name: string; is_owner: boolean; members: { id: number; full_name: string; status: string }[] } | null;
  zones: {
    id: number;
    zone_name: string;
    driver_name: string;
    transport_mode: string | null;
    available: boolean;
    time_slots: TimeSlot[];
    cooler_available: boolean;
    minimum_fee: number | null;
    currency: string;
    cells: number;
    pitstop_name: string | null;
  }[];
  stats: { delivered: number; upcoming: number; declined: number; earned: number; currency: string };
  jobs: AdminDriverJob[];
  ratings: RatingsBlock;
}

export interface AdminSellerTab {
  settings: {
    company_name: string;
    phone: string;
    pickup_address: string;
    szp_linked: boolean;
    selling_since: string | null;
  };
  stats: { orders: number; open: number; delivered: number; cancelled: number; paid_total: number; currency: string };
  listings: {
    id: number;
    name: string;
    /** The listing's cover photo, when it has one. */
    image_url: string | null;
    category: string;
    status: string;
    price: number | null;
    unit: string;
    currency: string;
    stock_qty: number;
    published_at: string | null;
    removed: boolean;
    orders: number;
  }[];
  orders: AdminOrderRow[];
}

export interface AdminBuyerTab {
  stats: { orders: number; open: number; delivered: number; cancelled: number; spent: number; currency: string };
  orders: AdminOrderRow[];
}

export interface AdminPitstopTab {
  storages: PitStopStorage[];
  stats: { stored_now: number; released: number; fees: number; problems: number; currency: string };
  ratings: RatingsBlock;
}

export interface AdminUserDetail {
  user: AdminUserSummary & { address: string; trustworthiness: number; roles_chosen: boolean; updated_at: string };
  driver: AdminDriverTab | null;
  seller: AdminSellerTab | null;
  buyer: AdminBuyerTab | null;
  pitstop: AdminPitstopTab | null;
  open_work: { orders: number; segments: number; packages: number };
  log: AuditEntry[];
}

export interface AdminOrderPatch {
  delivery_date?: string;
  delivery_slot?: TimeSlot;
  quantity?: number;
  receiver_phone?: string;
  notes?: string;
  reason?: string;
}
