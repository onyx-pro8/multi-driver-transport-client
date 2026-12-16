"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ImagePlus,
  Megaphone,
  PauseCircle,
  Rocket,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { usePaymentOptions } from "@/hooks/usePaymentOptions";
import { usePayoutState } from "@/hooks/usePayoutState";
import { photoToDataUrl } from "@/lib/imageResize";
import {
  addProductImage,
  broadcastProduct,
  createProduct,
  getMdtmsSettings,
  productImageSrc,
  removeProduct,
  removeProductImage,
  setProductCover,
  setProductStatus,
  updateProduct,
} from "@/lib/mdtmsApi";
import {
  CATEGORY_LABELS,
  DELIVERY_OPTION_LABELS,
  DRIVER_PAYMENT_TYPES,
  PAYMENT_TYPES,
  PAYMENT_TYPE_HINTS,
  PAYMENT_TYPE_LABELS,
  PRODUCT_CATEGORIES,
  PRODUCT_FIELD_LABELS,
  PRODUCT_TEMPERATURE_LABELS,
  PRODUCT_UNITS,
  TEMPERATURES,
  TIME_SLOTS,
  UNIT_LABELS,
  isWeightUnit,
  offerSlots,
  quantityLabel,
  slotLabel,
} from "@/lib/mdtmsLabels";
import { MAX_PACKAGES } from "@/lib/pricing";
import { showToast } from "@/lib/toast";
import { formatDate } from "@/lib/utils";
import type {
  DeliveryOption,
  MdtmsSettings,
  PaymentType,
  Product,
  ProductCategory,
  ProductInput,
  ProductUnit,
  Temperature,
  TimeSlot,
} from "@/types/mdtms";
import { CATEGORY_ICON, ProductStatusPill } from "./productUi";

const PinPickerMap = dynamic(
  () => import("@/components/map/PinPickerMap").then((m) => m.PinPickerMap),
  { ssr: false, loading: () => <div className="h-[300px] rounded-2xl bg-muted animate-pulse" /> },
);

const MAX_PHOTOS = 5;

interface FormState {
  name: string;
  description: string;
  category: ProductCategory;
  temperature: Temperature;
  unit: ProductUnit;
  price: string;
  stock_qty: string;
  min_qty: string;
  harvest_date: string;
  time_slots: TimeSlot[];
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  delivery_options: DeliveryOption[];
  payment_methods: PaymentType[];
  box_length_in: string;
  box_width_in: string;
  box_height_in: string;
  box_capacity: string;
  unit_weight_lbs: string;
}

/** The shipping box fields, as typed into the form. */
type BoxField = "box_length_in" | "box_width_in" | "box_height_in" | "box_capacity" | "unit_weight_lbs";

/** Counted units, as the label of how many one box holds: "Meals it holds". */
const COUNTED: Partial<Record<ProductUnit, string>> = { each: "Items", box: "Boxes", meal: "Meals" };

function text(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

function fromProduct(p: Product | null, fallback: { address: string; lat: number | null; lng: number | null }): FormState {
  return {
    name: p?.name ?? "",
    description: p?.description ?? "",
    category: p?.category ?? "vegetables",
    temperature: p?.temperature ?? "normal",
    unit: p?.unit ?? "kg",
    price: text(p?.price),
    stock_qty: p ? String(p.stock_qty) : "",
    min_qty: p ? String(p.min_qty) : "1",
    harvest_date: p?.harvest_date ?? new Date().toISOString().slice(0, 10),
    time_slots: p ? offerSlots(p.time_slots ?? [p.harvest_slot]) : ["anytime"],
    pickup_address: p?.pickup_address ?? fallback.address,
    pickup_lat: p?.pickup_lat ?? fallback.lat,
    pickup_lng: p?.pickup_lng ?? fallback.lng,
    delivery_options: p?.delivery_options ?? ["mdtms"],
    payment_methods: p?.payment_methods ?? ["cod"],
    box_length_in: text(p?.box_length_in),
    box_width_in: text(p?.box_width_in),
    box_height_in: text(p?.box_height_in),
    box_capacity: text(p?.box_capacity),
    unit_weight_lbs: text(p?.unit_weight_lbs),
  };
}

function positiveOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toInput(form: FormState): ProductInput {
  const price = form.price.trim() === "" ? null : Number(form.price);
  return {
    name: form.name,
    description: form.description,
    category: form.category,
    temperature: form.temperature,
    unit: form.unit,
    price: price != null && Number.isFinite(price) && price >= 0 ? price : null,
    stock_qty: Math.max(0, Number(form.stock_qty) || 0),
    min_qty: positiveOrNull(form.min_qty) ?? 1,
    harvest_date: form.harvest_date || null,
    time_slots: form.time_slots,
    pickup_address: form.pickup_address,
    pickup_lat: form.pickup_lat,
    pickup_lng: form.pickup_lng,
    delivery_options: form.delivery_options,
    payment_methods: form.payment_methods,
    box_length_in: positiveOrNull(form.box_length_in),
    box_width_in: positiveOrNull(form.box_width_in),
    box_height_in: positiveOrNull(form.box_height_in),
    box_capacity: positiveOrNull(form.box_capacity),
    unit_weight_lbs: isWeightUnit(form.unit) ? null : positiveOrNull(form.unit_weight_lbs),
  };
}

/** Same rules as the server, so the checklist updates while typing. */
function missingFields(form: FormState, photoCount: number, isNew: boolean): string[] {
  const input = toInput(form);
  const missing: string[] = [];
  if (photoCount === 0) missing.push("images");
  if (!form.name.trim()) missing.push("name");
  if (!form.description.trim()) missing.push("description");
  if (!input.price || input.price <= 0) missing.push("price");
  if (isNew && !((input.stock_qty ?? 0) > 0)) missing.push("stock_qty");
  if (!form.harvest_date) missing.push("harvest_date");
  if (!form.pickup_address.trim() || form.pickup_lat == null || form.pickup_lng == null) {
    missing.push("pickup_location");
  }
  if (form.delivery_options.length === 0) missing.push("delivery_options");
  if (form.payment_methods.length === 0) missing.push("payment_methods");
  if (form.delivery_options.includes("mdtms")) {
    if (!(input.box_length_in && input.box_width_in && input.box_height_in)) missing.push("box_size");
    if (!input.box_capacity) missing.push("box_capacity");
    if (!isWeightUnit(form.unit) && !input.unit_weight_lbs) missing.push("unit_weight_lbs");
  }
  return missing;
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function ProductForm({ product, onChanged }: { product: Product | null; onChanged?: (p: Product) => void }) {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState<FormState>(() =>
    fromProduct(product, { address: user?.address ?? "", lat: user?.lat ?? null, lng: user?.lng ?? null }),
  );
  const [queued, setQueued] = useState<string[]>([]);
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const [busy, setBusy] = useState<"save" | "publish" | "pause" | "share" | "delete" | "photo" | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getMdtmsSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  const photoCount = product ? product.images.length : queued.length;
  const isDraft = !product || product.status === "draft";
  const missing = useMemo(() => missingFields(form, photoCount, isDraft), [form, photoCount, isDraft]);
  const onSale = product?.status === "published" || product?.status === "sold_out";
  const options = usePaymentOptions();
  const payouts = usePayoutState();
  const currency = product?.currency ?? options?.default_currency ?? "USD";
  // "Online" is a card payment inside MDTMS once the seller is registered for payouts.
  const card =
    product?.offer?.card ||
    Boolean(options?.card_payments && currency === options.currency && payouts?.status === "active");
  const onlineHint = card
    ? "The buyer pays by card in MDTMS. Your part goes to your bank account."
    : options?.card_payments && payouts && payouts.status !== "active"
      ? "Paid online outside MDTMS. Register for payouts to take cards in MDTMS."
      : PAYMENT_TYPE_HINTS.online;
  const pickupOnly = form.delivery_options.length > 0 && !form.delivery_options.includes("mdtms");
  // The shipping box: lb and kg weigh what they say, so only counted units ask for a weight.
  const unitName = UNIT_LABELS[form.unit];
  const boxCapacity = positiveOrNull(form.box_capacity);
  const boxFields: [BoxField, string][] = [
    ["box_length_in", "Length (in)"],
    ["box_width_in", "Width (in)"],
    ["box_height_in", "Height (in)"],
    ["box_capacity", isWeightUnit(form.unit) ? `Holds up to (${unitName})` : `${COUNTED[form.unit] ?? "Units"} it holds`],
  ];
  if (!isWeightUnit(form.unit)) {
    boxFields.push(["unit_weight_lbs", `Weight of one ${form.unit === "each" ? "item" : unitName} (lb)`]);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleDelivery(option: DeliveryOption) {
    setForm((current) => {
      const has = current.delivery_options.includes(option);
      const delivery = has
        ? current.delivery_options.filter((o) => o !== option)
        : [...current.delivery_options, option];
      // Without drivers nobody can carry COD or PFF money.
      const payments =
        delivery.length > 0 && !delivery.includes("mdtms")
          ? current.payment_methods.filter((p) => !DRIVER_PAYMENT_TYPES.includes(p))
          : current.payment_methods;
      return { ...current, delivery_options: delivery, payment_methods: payments };
    });
  }

  /** "Anytime" stands alone; the last slot cannot be taken away, so there is always one. */
  function toggleSlot(slot: TimeSlot) {
    setForm((current) => {
      if (slot === "anytime") return { ...current, time_slots: ["anytime"] };
      const clock = current.time_slots.filter((s) => s !== "anytime");
      const next = clock.includes(slot) ? clock.filter((s) => s !== slot) : [...clock, slot];
      return next.length === 0 ? current : { ...current, time_slots: offerSlots(next) };
    });
  }

  function togglePayment(type: PaymentType) {
    setForm((current) => ({
      ...current,
      payment_methods: current.payment_methods.includes(type)
        ? current.payment_methods.filter((p) => p !== type)
        : [...current.payment_methods, type],
    }));
  }

  async function pickPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - photoCount;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    if (chosen.length < files.length) showToast(`A listing can have ${MAX_PHOTOS} photos`, "info");
    setBusy("photo");
    try {
      let latest = product;
      for (const file of chosen) {
        const dataUrl = await photoToDataUrl(file);
        if (latest) latest = await addProductImage(latest.id, dataUrl);
        else setQueued((q) => [...q, dataUrl]);
      }
      if (latest && product) onChanged?.(latest);
    } catch (err) {
      showToast(errorText(err, "Could not add the photo"), "error");
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function deletePhoto(imageId: number) {
    if (!product) return;
    setBusy("photo");
    try {
      onChanged?.(await removeProductImage(product.id, imageId));
    } catch (err) {
      showToast(errorText(err, "Could not remove the photo"), "error");
    } finally {
      setBusy(null);
    }
  }

  async function makeCover(imageId: number) {
    if (!product) return;
    setBusy("photo");
    try {
      onChanged?.(await setProductCover(product.id, imageId));
    } catch (err) {
      showToast(errorText(err, "Could not change the cover photo"), "error");
    } finally {
      setBusy(null);
    }
  }

  async function save(publish: boolean) {
    setError("");
    setBusy(publish ? "publish" : "save");
    try {
      const input = toInput(form);
      let saved = product ? await updateProduct(product.id, input) : await createProduct(input);
      if (!product) {
        for (const dataUrl of queued) saved = await addProductImage(saved.id, dataUrl);
        setQueued([]);
      }
      if (publish) saved = await setProductStatus(saved.id, "publish");
      showToast(publish ? "Your listing is on sale" : "Listing saved", "success");
      if (!product) router.replace(`/listings/${saved.id}`);
      else onChanged?.(saved);
    } catch (err) {
      setError(errorText(err, "Could not save the listing"));
    } finally {
      setBusy(null);
    }
  }

  async function pause() {
    if (!product) return;
    setBusy("pause");
    try {
      onChanged?.(await setProductStatus(product.id, "pause"));
      showToast("Listing paused. Buyers cannot order it until you publish again.", "info");
    } catch (err) {
      setError(errorText(err, "Could not pause the listing"));
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    if (!product) return;
    setBusy("share");
    try {
      const result = await broadcastProduct(product.id);
      onChanged?.(result.product);
      showToast(
        result.delivered_count > 0
          ? `Shared with ${result.delivered_count} Safe Zone Patrol user(s) near the pickup point`
          : result.note || "Shared, but nobody is in a zone near the pickup point yet",
        result.delivered_count > 0 ? "success" : "info",
      );
    } catch (err) {
      showToast(errorText(err, "Could not share the listing"), "error");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!product) return;
    if (!window.confirm(`Delete "${product.name || "this listing"}"?`)) return;
    setBusy("delete");
    try {
      const result = await removeProduct(product.id);
      showToast(
        result.removed === "hidden" ? "Listing removed. Its orders keep their history." : "Listing deleted",
        "success",
      );
      router.replace("/listings");
    } catch (err) {
      setError(errorText(err, "Could not delete the listing"));
      setBusy(null);
    }
  }

  const photos: { key: string; src: string; id?: number }[] = product
    ? product.images.map((img) => ({ key: String(img.id), src: productImageSrc(img.url) ?? "", id: img.id }))
    : queued.map((src, i) => ({ key: `q${i}`, src }));

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Photos</CardTitle>
            <p className="text-sm text-muted-foreground">
              Up to {MAX_PHOTOS} photos. The first one is the cover buyers see on Safe Zone Patrol.
            </p>
          </CardHeader>
          <CardContent className="p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {photos.map((photo, index) => (
                <div key={photo.key} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local previews and API photos */}
                  <img src={photo.src} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      Cover
                    </span>
                  ) : null}
                  <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    {photo.id && index > 0 ? (
                      <button
                        type="button"
                        onClick={() => makeCover(photo.id!)}
                        disabled={busy !== null}
                        className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/75"
                        aria-label="Make cover photo"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        photo.id ? deletePhoto(photo.id) : setQueued((q) => q.filter((_, i) => i !== index))
                      }
                      disabled={busy !== null}
                      className="rounded-full bg-black/60 p-1.5 text-white hover:bg-red-600"
                      aria-label="Remove photo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {photoCount < MAX_PHOTOS ? (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={busy !== null}
                  className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
                >
                  <ImagePlus className="h-6 w-6" />
                  {busy === "photo" ? "Adding…" : "Add photo"}
                </button>
              ) : null}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => pickPhotos(e.target.files)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Item</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="space-y-2">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                placeholder="e.g. Fresh strawberries"
                maxLength={120}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-description">Description</Label>
              <Textarea
                id="product-description"
                placeholder="What it is, how it was grown or made, how to keep it"
                maxLength={2000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <div className="flex flex-wrap gap-2">
                {PRODUCT_CATEGORIES.map((category) => {
                  const Icon = CATEGORY_ICON[category];
                  return (
                    <ChoiceChip key={category} active={form.category === category} onClick={() => set("category", category)}>
                      <Icon className="h-4 w-4" />
                      {CATEGORY_LABELS[category]}
                    </ChoiceChip>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Temperature</Label>
              <div className="flex flex-wrap gap-2">
                {TEMPERATURES.map((temp) => (
                  <ChoiceChip key={temp} active={form.temperature === temp} onClick={() => set("temperature", temp)}>
                    {PRODUCT_TEMPERATURE_LABELS[temp]}
                  </ChoiceChip>
                ))}
              </div>
              {form.temperature !== "normal" ? (
                <p className="text-xs text-muted-foreground">
                  Only drivers with a storage cooler and matching Pit-Stops will be offered this item.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Price and quantity</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="product-price">Price{currency === "CAD" ? " (CAD)" : ""}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <Input
                  id="product-price"
                  type="number"
                  min={0}
                  step={0.01}
                  className="pl-7"
                  value={form.price}
                  onChange={(e) => set("price", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-unit">Per</Label>
              <Select id="product-unit" value={form.unit} onChange={(e) => set("unit", e.target.value as ProductUnit)}>
                {PRODUCT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {UNIT_LABELS[unit]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-stock">In stock ({UNIT_LABELS[form.unit]})</Label>
              <Input
                id="product-stock"
                type="number"
                min={0}
                step="any"
                value={form.stock_qty}
                onChange={(e) => set("stock_qty", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-min">Smallest order</Label>
              <Input
                id="product-min"
                type="number"
                min={0.001}
                step="any"
                value={form.min_qty}
                onChange={(e) => set("min_qty", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preparation</CardTitle>
            <p className="text-sm text-muted-foreground">When the item is prepared or made ready.</p>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="max-w-[220px] space-y-2">
              <Label htmlFor="product-harvest">Prep date</Label>
              <Input
                id="product-harvest"
                type="date"
                value={form.harvest_date}
                onChange={(e) => set("harvest_date", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Time slots</Label>
              <p className="text-xs text-muted-foreground">
                Choose every time that suits you. The buyer picks one of them. Anytime means the whole day.
              </p>
              <div className="flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => (
                  <ChoiceChip key={slot} active={form.time_slots.includes(slot)} onClick={() => toggleSlot(slot)}>
                    {slotLabel(slot, settings)}
                  </ChoiceChip>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pickup location</CardTitle>
            <p className="text-sm text-muted-foreground">Where the first driver or the buyer collects the item.</p>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            <AddressSearchInput
              value={form.pickup_address}
              onChange={(value) => set("pickup_address", value)}
              onPick={(place) =>
                setForm((current) => ({
                  ...current,
                  pickup_address: place.label,
                  pickup_lat: place.lat,
                  pickup_lng: place.lng,
                }))
              }
              placeholder="Search the pickup address"
            />
            <PinPickerMap
              lat={form.pickup_lat}
              lng={form.pickup_lng}
              fallback={user?.lat != null && user?.lng != null ? { lat: user.lat, lng: user.lng } : undefined}
              onPick={(lat, lng) =>
                setForm((current) => ({
                  ...current,
                  pickup_lat: Math.round(lat * 1e6) / 1e6,
                  pickup_lng: Math.round(lng * 1e6) / 1e6,
                }))
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery and payment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 p-5">
            {product?.offer?.limited && product.offer.delivery_options.length === 0 ? (
              <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                Buyers cannot order this item until you register for payouts. Until then you can also sell it for Pick-up
                with Cash.
              </p>
            ) : null}
            <div className="space-y-2">
              <Label>Delivery</Label>
              <div className="flex flex-wrap gap-2">
                {(["mdtms", "pickup"] as DeliveryOption[]).map((option) => (
                  <ChoiceChip
                    key={option}
                    active={form.delivery_options.includes(option)}
                    onClick={() => toggleDelivery(option)}
                  >
                    {DELIVERY_OPTION_LABELS[option]}
                  </ChoiceChip>
                ))}
              </div>
            </div>
            {form.delivery_options.includes("mdtms") ? (
              <div className="space-y-2">
                <Label>Shipping box</Label>
                <p className="text-xs text-muted-foreground">
                  The smallest box or container you ship in, and how much it holds. An order goes out in as many of
                  these as it fills, and drivers are matched to each box by its size and weight.
                  {boxCapacity
                    ? ` One delivery takes up to ${MAX_PACKAGES} boxes: ${quantityLabel(MAX_PACKAGES * boxCapacity, form.unit)}.`
                    : ""}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {boxFields.map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label htmlFor={`product-${key}`} className="text-xs text-muted-foreground">
                        {label}
                      </Label>
                      <Input
                        id={`product-${key}`}
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={form[key]}
                        onChange={(e) => set(key, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Payment you accept</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {PAYMENT_TYPES.map((type) => {
                  const blocked = pickupOnly && DRIVER_PAYMENT_TYPES.includes(type);
                  const active = form.payment_methods.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      disabled={blocked}
                      onClick={() => togglePayment(type)}
                      className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        {active ? (
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground/60" />
                        )}
                        {type === "online" && card ? "Card" : PAYMENT_TYPE_LABELS[type]}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {blocked ? "Needs MDTMS delivery." : type === "online" ? onlineHint : PAYMENT_TYPE_HINTS[type]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Ready to sell</p>
              {product ? <ProductStatusPill status={product.status} /> : null}
            </div>
            <ul className="space-y-2 text-sm">
              {Object.keys(PRODUCT_FIELD_LABELS)
                .filter((field) => field !== "stock_qty" || isDraft)
                .filter((field) => form.delivery_options.includes("mdtms") || !/^(unit|box)_/.test(field))
                .filter((field) => field !== "unit_weight_lbs" || !isWeightUnit(form.unit))
                .map((field) => {
                  const done = !missing.includes(field);
                  return (
                    <li key={field} className="flex items-center gap-2">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground/50" />
                      )}
                      <span className={done ? "text-foreground" : "text-muted-foreground"}>
                        {PRODUCT_FIELD_LABELS[field]}
                      </span>
                    </li>
                  );
                })}
            </ul>
            {error ? (
              <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                {error}
              </p>
            ) : null}
            <div className="grid gap-2">
              {!onSale ? (
                <Button size="lg" onClick={() => save(true)} disabled={busy !== null || missing.length > 0}>
                  <Rocket className="h-4 w-4" />
                  {busy === "publish" ? "Publishing…" : "Save and publish"}
                </Button>
              ) : null}
              <Button
                size="lg"
                variant={onSale ? "primary" : "outline"}
                onClick={() => save(false)}
                disabled={busy !== null}
              >
                {busy === "save" ? "Saving…" : product ? "Save changes" : "Save draft"}
              </Button>
              {onSale ? (
                <Button variant="outline" onClick={pause} disabled={busy !== null}>
                  <PauseCircle className="h-4 w-4" />
                  {busy === "pause" ? "Pausing…" : "Pause sales"}
                </Button>
              ) : null}
              {product ? (
                <Button variant="danger" onClick={remove} disabled={busy !== null}>
                  <Trash2 className="h-4 w-4" />
                  {busy === "delete" ? "Deleting…" : "Delete listing"}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {product ? (
          <Card>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-primary" />
                <p className="font-semibold">Share on Safe Zone Patrol</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Sends a SERVICE message (Products) from your Safe Zone Patrol account to people in zones around the
                pickup point, with a View product button.
              </p>
              {!product.seller_on_szp ? (
                <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  Sign in once with Safe Zone Patrol to link your account first.
                </p>
              ) : null}
              {product.last_broadcast_at ? (
                <p className="text-xs text-muted-foreground">
                  Last shared {formatDate(product.last_broadcast_at)}
                  {product.last_broadcast_count != null ? ` · reached ${product.last_broadcast_count}` : ""}
                  {product.last_broadcast_note ? ` · ${product.last_broadcast_note}` : ""}
                </p>
              ) : null}
              <Button
                className="w-full"
                variant="secondary"
                onClick={share}
                disabled={busy !== null || product.status !== "published" || !product.seller_on_szp}
              >
                <Megaphone className="h-4 w-4" />
                {busy === "share" ? "Sharing…" : "Share now"}
              </Button>
              {product.status !== "published" ? (
                <p className="text-xs text-muted-foreground">Publish the listing with stock to share it.</p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}
