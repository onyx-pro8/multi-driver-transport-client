import type {
  DeliveryOption,
  MdtmsSettings,
  PaymentType,
  ProductCategory,
  ProductStatus,
  ProductUnit,
  StorageStatus,
  Temperature,
  TimeSlot,
} from "@/types/mdtms";

/** Draft zone settings for zone-shaped objects built from other data (maps, graphs). */
export const ZONE_DRAFT_DEFAULTS = {
  time_slots: ["anytime"] as TimeSlot[],
  cooler_available: false,
  max_length_in: null,
  max_width_in: null,
  max_depth_in: null,
  max_weight_lbs: null,
  pitstop_storage_id: null,
  pitstop_auto: true,
  pitstop: null,
};

export const TIME_SLOTS: TimeSlot[] = ["morning", "noon", "evening", "anytime"];
export const TEMPERATURES: Temperature[] = ["normal", "chilled", "frozen"];

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  morning: "Morning",
  noon: "Noon",
  evening: "Evening",
  anytime: "Anytime",
};

export const TEMPERATURE_LABELS: Record<Temperature, string> = {
  normal: "Normal",
  chilled: "Chilled",
  frozen: "Frozen",
};

/** Sellers see "Cooler" for chilled, as in the Draft. */
export const PRODUCT_TEMPERATURE_LABELS: Record<Temperature, string> = {
  normal: "Normal",
  chilled: "Cooler",
  frozen: "Frozen",
};

export const STORAGE_STATUS_LABELS: Record<StorageStatus, string> = {
  draft: "Draft",
  pending: "Waiting for approval",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const STORAGE_FIELD_LABELS: Record<string, string> = {
  name: "Storage name",
  company_name: "Company name",
  location: "GPS location",
  dimensions: "Dimensions (L × W × D)",
  max_weight_lbs: "Maximum weight",
  quantity: "Quantity",
  available_from: "Available from",
  time_slots: "Time slots",
  user_rate_per_hour: "Cost per hour",
};

function clock12(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 && h < 24 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m ? `${hour}:${String(m).padStart(2, "0")}${suffix}` : `${hour}${suffix}`;
}

/** "Morning (6am–12pm)", or just the name when hours are unknown. */
export function slotLabel(slot: TimeSlot, settings?: MdtmsSettings | null): string {
  if (slot === "anytime" || !settings) return TIME_SLOT_LABELS[slot];
  const hours = settings.slot_hours[slot];
  return `${TIME_SLOT_LABELS[slot]} (${clock12(hours.start)}–${clock12(hours.end)})`;
}

const CLOCK_SLOTS: TimeSlot[] = ["morning", "noon", "evening"];

/** A seller's time slots: "anytime" alone covers the whole day, otherwise the clock slots in day order. */
export function offerSlots(slots: readonly TimeSlot[]): TimeSlot[] {
  if (slots.length === 0 || slots.includes("anytime")) return ["anytime"];
  return CLOCK_SLOTS.filter((slot) => slots.includes(slot));
}

/** The slots a buyer may choose from: the seller's, or all four when the seller offers the whole day. */
export function buyerSlots(offered: readonly TimeSlot[]): TimeSlot[] {
  const slots = offerSlots(offered);
  return slots.includes("anytime") || slots.length === CLOCK_SLOTS.length ? [...TIME_SLOTS] : slots;
}

export function slotsSummary(slots: TimeSlot[]): string {
  if (slots.length === 0) return "No time slots";
  return slots.map((slot) => TIME_SLOT_LABELS[slot]).join(", ");
}

export function money(value: number | null | undefined, suffix = ""): string {
  if (value == null) return "—";
  return `$${value.toFixed(2)}${suffix}`;
}

/** An amount paid by card or to a bank, where the currency matters: "CA$1,234.50". */
export function cad(value: number): string {
  const amount = Math.abs(value).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${value < 0 ? "−" : ""}CA$${amount}`;
}

export function dimensions(
  l: number | null | undefined,
  w: number | null | undefined,
  d: number | null | undefined
): string {
  if (!l || !w || !d) return "—";
  return `${l} × ${w} × ${d} in`;
}

// ---------------------------------------------------------------------------
// Seller listings
// ---------------------------------------------------------------------------

export const PRODUCT_CATEGORIES: ProductCategory[] = ["vegetables", "fruits", "meat", "meals", "miscellaneous"];

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  vegetables: "Vegetables",
  fruits: "Fruits",
  meat: "Meat",
  meals: "Meals",
  miscellaneous: "Miscellaneous",
};

export const PRODUCT_UNITS: ProductUnit[] = ["kg", "lb", "each", "box", "meal"];

export const UNIT_LABELS: Record<ProductUnit, string> = {
  kg: "kg",
  lb: "lb",
  each: "each",
  box: "box",
  meal: "meal",
};

/** lb and kg are weights: one of them weighs what it says, so the seller is not asked for it. */
export function isWeightUnit(unit: ProductUnit): boolean {
  return unit === "lb" || unit === "kg";
}

/** Units that take a plural form ("2 boxes"); weights and "each" stay as they are. */
const UNIT_PLURALS: Partial<Record<ProductUnit, string>> = { box: "boxes", meal: "meals" };

export const DELIVERY_OPTION_LABELS: Record<DeliveryOption, string> = {
  mdtms: "MDTMS delivery",
  pickup: "Buyer picks up",
};

export const PAYMENT_TYPES: PaymentType[] = ["pff", "cod", "cash", "online"];

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  pff: "Pay to Forwarder (PFF)",
  cod: "Cash on Delivery (COD)",
  cash: "Cash",
  online: "Online",
};

export const PAYMENT_TYPE_HINTS: Record<PaymentType, string> = {
  pff: "The buyer pays a driver first; the money travels to you before the goods leave.",
  cod: "The last driver collects the money when the goods arrive.",
  cash: "Paid in cash directly between buyer and seller.",
  online: "Paid online outside MDTMS; MDTMS only records it.",
};

/** Payment types that need a driver to carry the money. */
export const DRIVER_PAYMENT_TYPES: PaymentType[] = ["pff", "cod"];

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: "Draft",
  published: "On sale",
  paused: "Paused",
  sold_out: "Sold out",
};

export const PRODUCT_FIELD_LABELS: Record<string, string> = {
  images: "At least one photo",
  name: "Name",
  description: "Description",
  price: "Price",
  stock_qty: "Quantity in stock",
  harvest_date: "Prep date",
  pickup_location: "Pickup location",
  delivery_options: "Delivery option",
  payment_methods: "Accepted payment",
  box_size: "Shipping box size",
  box_capacity: "How much one box holds",
  unit_weight_lbs: "Weight per unit",
};

export function priceLabel(price: number | null | undefined, unit: ProductUnit): string {
  return price == null ? "No price" : `${money(price)} / ${UNIT_LABELS[unit]}`;
}

export function quantityLabel(qty: number, unit: ProductUnit): string {
  const n = Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  const word = qty === 1 ? UNIT_LABELS[unit] : (UNIT_PLURALS[unit] ?? UNIT_LABELS[unit]);
  return `${n} ${word}`;
}
