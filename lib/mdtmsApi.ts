import { API_BASE, apiRequest } from "./http";
import type { DriverZone, Order } from "@/types";
import type {
  BroadcastResult,
  CompanyJob,
  CompanyMember,
  CompanyMembership,
  DeliveryOption,
  PaymentType,
  TimeSlot,
  MdtmsSettings,
  MdtmsSettingsPatch,
  Product,
  ProductCounts,
  ProductInput,
  ProductPreview,
  ProductStatus,
  PitStopStorage,
  StorageCounts,
  StorageInput,
  StorageSearch,
  StorageStatus,
} from "@/types/mdtms";

export function toQuery(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

// ---------------------------------------------------------------------------
// Workflow settings
// ---------------------------------------------------------------------------

export function getMdtmsSettings(): Promise<MdtmsSettings> {
  return apiRequest<MdtmsSettings>("/api/mdtms-settings", { cacheOptions: { ttlMs: 60_000 } });
}

export function updateMdtmsSettings(patch: MdtmsSettingsPatch): Promise<MdtmsSettings> {
  return apiRequest<MdtmsSettings>("/api/mdtms-settings", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

// ---------------------------------------------------------------------------
// Pit-Stop storage
// ---------------------------------------------------------------------------

export function listMyStorages(): Promise<{ items: PitStopStorage[]; summary: StorageCounts }> {
  return apiRequest("/api/pitstops/mine");
}

export function getStorage(id: number): Promise<PitStopStorage> {
  return apiRequest(`/api/pitstops/${id}`);
}

export function createStorage(input: StorageInput): Promise<PitStopStorage> {
  return apiRequest("/api/pitstops", { method: "POST", body: JSON.stringify(input) });
}

export function updateStorage(id: number, input: StorageInput): Promise<PitStopStorage> {
  return apiRequest(`/api/pitstops/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export function submitStorage(id: number): Promise<PitStopStorage> {
  return apiRequest(`/api/pitstops/${id}/submit`, { method: "POST" });
}

export function removeStorage(id: number): Promise<void> {
  return apiRequest(`/api/pitstops/${id}`, { method: "DELETE" });
}

export function searchStorages(search: StorageSearch): Promise<{ items: PitStopStorage[] }> {
  return apiRequest(`/api/pitstops/search${toQuery({ ...search })}`);
}

export function adminListStorages(filter: {
  status?: StorageStatus;
  owner_user_id?: number;
  q?: string;
}): Promise<{ items: PitStopStorage[] }> {
  return apiRequest(`/api/pitstops/admin/all${toQuery(filter)}`);
}

export function adminUpdateStorageRates(
  id: number,
  input: { system_rate_per_hour?: number | null; use_system_rate?: boolean }
): Promise<PitStopStorage> {
  return apiRequest(`/api/pitstops/admin/${id}/rates`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function adminReviewStorage(
  id: number,
  action: "approve" | "reject" | "suspend" | "reinstate",
  note?: string
): Promise<PitStopStorage> {
  return apiRequest(`/api/pitstops/admin/${id}/review`, {
    method: "POST",
    body: JSON.stringify({ action, note }),
  });
}

// ---------------------------------------------------------------------------
// Driver companies
// ---------------------------------------------------------------------------

export function listCompanyMembers(): Promise<{ items: CompanyMember[] }> {
  return apiRequest("/api/driver-company/members");
}

export function inviteCompanyDriver(email: string): Promise<{ items: CompanyMember[] }> {
  return apiRequest("/api/driver-company/members", { method: "POST", body: JSON.stringify({ email }) });
}

export function removeCompanyDriver(driverId: number): Promise<void> {
  return apiRequest(`/api/driver-company/members/${driverId}`, { method: "DELETE" });
}

export function listMemberZones(driverId: number): Promise<{ items: DriverZone[] }> {
  return apiRequest(`/api/driver-company/members/${driverId}/zones`);
}

export function listCompanyJobs(): Promise<{ items: CompanyJob[] }> {
  return apiRequest("/api/driver-company/jobs");
}

export function listMyCompanies(): Promise<{ items: CompanyMembership[] }> {
  return apiRequest("/api/driver-company/mine");
}

export function respondToCompany(companyId: number, accept: boolean): Promise<{ items: CompanyMembership[] }> {
  return apiRequest(`/api/driver-company/mine/${companyId}/respond`, {
    method: "POST",
    body: JSON.stringify({ accept }),
  });
}

export function leaveCompany(companyId: number): Promise<void> {
  return apiRequest(`/api/driver-company/mine/${companyId}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Seller listings
// ---------------------------------------------------------------------------

/** Listing photos are served by the API; turn their path into a full address. */
export function productImageSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("http") ? url : `${API_BASE}${url}`;
}

export function listMyProducts(): Promise<{ items: Product[]; counts: ProductCounts }> {
  return apiRequest("/api/products/mine");
}

export function getProduct(id: number): Promise<Product> {
  return apiRequest(`/api/products/${id}`);
}

export function getProductPreview(id: number): Promise<ProductPreview> {
  return apiRequest(`/api/products/${id}/preview`, { public: true });
}

export function createProduct(input: ProductInput): Promise<Product> {
  return apiRequest("/api/products", { method: "POST", body: JSON.stringify(input) });
}

export function updateProduct(id: number, input: ProductInput): Promise<Product> {
  return apiRequest(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export function setProductStatus(id: number, action: "publish" | "pause"): Promise<Product> {
  return apiRequest(`/api/products/${id}/status`, { method: "POST", body: JSON.stringify({ action }) });
}

export function removeProduct(id: number): Promise<{ removed: "deleted" | "hidden" }> {
  return apiRequest(`/api/products/${id}`, { method: "DELETE" });
}

export function addProductImage(id: number, dataUrl: string): Promise<Product> {
  return apiRequest(`/api/products/${id}/images`, {
    method: "POST",
    body: JSON.stringify({ data_url: dataUrl }),
  });
}

export function removeProductImage(id: number, imageId: number): Promise<Product> {
  return apiRequest(`/api/products/${id}/images/${imageId}`, { method: "DELETE" });
}

export function setProductCover(id: number, imageId: number): Promise<Product> {
  return apiRequest(`/api/products/${id}/images/${imageId}/cover`, { method: "POST" });
}

export function broadcastProduct(id: number): Promise<BroadcastResult> {
  return apiRequest(`/api/products/${id}/broadcast`, { method: "POST" });
}

export function adminListProducts(filter: {
  search?: string;
  status?: ProductStatus | "";
  seller_id?: number;
  include_removed?: boolean;
}): Promise<{ items: Product[]; counts: ProductCounts }> {
  return apiRequest(`/api/products/admin/all${toQuery({ ...filter })}`);
}

// ---------------------------------------------------------------------------
// Buyer orders from a listing
// ---------------------------------------------------------------------------

export interface ProductOrderInput {
  product_id: number;
  quantity: number;
  payment_type: PaymentType;
  shipment_method: DeliveryOption;
  delivery_date: string;
  delivery_slot: TimeSlot;
  destination_address?: string;
  destination_lat?: number | null;
  destination_lng?: number | null;
  notes?: string;
}

export function orderFromProduct(input: ProductOrderInput): Promise<Order> {
  return apiRequest("/api/orders/from-product", { method: "POST", body: JSON.stringify(input) });
}

export function cancelOrder(orderId: number, reason: string): Promise<Order> {
  return apiRequest(`/api/orders/${orderId}/cancel`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function markOrderCollected(orderId: number): Promise<Order> {
  return apiRequest(`/api/orders/${orderId}/collected`, { method: "POST" });
}

export interface RouteRequestResult {
  comparison: import("@/types").OrderRouteCostComparison;
  /** Drivers asked for a price because the system had none for their segment. */
  cost_requests_sent: number;
  /** Segments still waiting for a driver's price. */
  cost_requests_waiting: number;
  /** No route reaches the buyer: a driver next to the gap was asked to cover it. */
  extension: import("@/types/inbox").ExtensionAsk | null;
}

/** ROUTE-REQUEST: search routes and ask drivers to price segments without a price. */
export function requestOrderRoutes(orderId: number): Promise<RouteRequestResult> {
  return apiRequest(`/api/orders/${orderId}/route-request`, { method: "POST" });
}

/** Pick-up orders: the item is packed and the buyer can collect it. */
export function markReadyForCollection(orderId: number): Promise<Order> {
  return apiRequest(`/api/orders/${orderId}/ready-for-collection`, { method: "POST" });
}
