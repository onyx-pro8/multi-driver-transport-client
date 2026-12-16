"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { ThemeToggleButton } from "@/components/layout/ThemeToggleButton";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { CATEGORY_ICON, ProductCover } from "@/components/products/productUi";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { startSzpLogin } from "@/lib/auth";
import {
  getMdtmsSettings,
  getProduct,
  getProductPreview,
  orderFromProduct,
  productImageSrc,
} from "@/lib/mdtmsApi";
import {
  CATEGORY_LABELS,
  DELIVERY_OPTION_LABELS,
  DRIVER_PAYMENT_TYPES,
  PAYMENT_TYPE_HINTS,
  PAYMENT_TYPE_LABELS,
  PRODUCT_TEMPERATURE_LABELS,
  TIME_SLOTS,
  UNIT_LABELS,
  money,
  priceLabel,
  quantityLabel,
  buyerSlots,
  slotLabel,
  slotsSummary,
} from "@/lib/mdtmsLabels";
import { MAX_PACKAGES } from "@/lib/pricing";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import type {
  DeliveryOption,
  MdtmsSettings,
  PaymentType,
  Product,
  ProductPreview,
  TimeSlot,
} from "@/types/mdtms";

const PinPickerMap = dynamic(
  () => import("@/components/map/PinPickerMap").then((m) => m.PinPickerMap),
  { ssr: false, loading: () => <div className="h-[260px] animate-pulse rounded-2xl bg-muted" /> },
);

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function longDate(text: string | null): string {
  if (!text) return "—";
  return new Date(`${text}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user, isLoading } = useAuth();
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [missing, setMissing] = useState(false);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setMissing(true);
      return;
    }
    getProductPreview(id)
      .then(setPreview)
      .catch(() => setMissing(true));
  }, [id]);

  useEffect(() => {
    if (!user || !preview) return;
    getProduct(id)
      .then(setProduct)
      .catch(() => setProduct(null));
  }, [user, preview, id]);

  const images = preview?.images ?? [];
  const mainSrc = productImageSrc(images[photo]?.url ?? preview?.image_url);
  const isOwner = Boolean(user && product && product.seller_user_id === user.id);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href={user ? "/dashboard" : "/"}>
            <BrandWordmark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            {user ? (
              <Link
                href="/purchases"
                className="inline-flex h-9 items-center rounded-xl border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
              >
                My purchases
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        {missing ? (
          <Card className="mx-auto max-w-lg">
            <CardContent className="space-y-2 p-8 text-center">
              <p className="text-lg font-semibold">This item is not available</p>
              <p className="text-sm text-muted-foreground">The seller may have removed it. Check Safe Zone Patrol for other offers.</p>
            </CardContent>
          </Card>
        ) : !preview ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="aspect-square animate-pulse rounded-3xl bg-muted" />
            <div className="h-96 animate-pulse rounded-3xl bg-muted" />
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section className="space-y-3 lg:sticky lg:top-24">
              <div className="aspect-square overflow-hidden rounded-3xl border border-border bg-muted shadow-card">
                {mainSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photos come from the API
                  <img src={mainSrc} alt={preview.name} className="h-full w-full object-cover" />
                ) : (
                  <ProductCover
                    url={null}
                    category={preview.category}
                    alt={preview.name}
                    sizes="(min-width: 1024px) 560px, 100vw"
                    fallbackLabel
                  />
                )}
              </div>
              {images.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setPhoto(i)}
                      aria-label={`Show photo ${i + 1}`}
                      className={cn(
                        "h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2",
                        i === photo ? "border-primary" : "border-transparent opacity-80 hover:opacity-100",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- photos come from the API */}
                      <img src={productImageSrc(img.url) ?? ""} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="space-y-5">
              <ProductFacts preview={preview} />

              {isLoading ? null : !user ? (
                <SignInCard productId={id} available={preview.available} />
              ) : isOwner ? (
                <Card>
                  <CardContent className="space-y-3 p-5">
                    <p className="font-semibold">This is your listing</p>
                    <p className="text-sm text-muted-foreground">This is how buyers see it.</p>
                    <Link href={`/listings/${id}`} className="text-sm font-medium text-primary hover:underline">
                      Edit listing
                    </Link>
                  </CardContent>
                </Card>
              ) : !preview.available || !product ? (
                <Card>
                  <CardContent className="space-y-2 p-5">
                    <p className="font-semibold">{preview.status === "sold_out" ? "Sold out" : "Not on sale right now"}</p>
                    <p className="text-sm text-muted-foreground">
                      The seller is not taking orders for this item at the moment.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <OrderForm product={product} />
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

function ProductFacts({ preview }: { preview: ProductPreview }) {
  const Icon = CATEGORY_ICON[preview.category];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <Icon className="h-3.5 w-3.5" />
          {CATEGORY_LABELS[preview.category]}
        </span>
        <TemperatureBadge temperature={preview.temperature} label={PRODUCT_TEMPERATURE_LABELS[preview.temperature]} />
      </div>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{preview.name}</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Store className="h-4 w-4" /> {preview.seller_name}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="text-3xl font-bold text-primary">{priceLabel(preview.price, preview.unit)}</p>
        <p className="pb-1 text-sm text-muted-foreground">{quantityLabel(preview.stock_qty, preview.unit)} left</p>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5">
          <CalendarDays className="h-4 w-4 text-primary" />
          Prep date {longDate(preview.harvest_date)}
          {(preview.time_slots ?? [preview.harvest_slot]).includes("anytime")
            ? ""
            : ` · ${slotsSummary(preview.time_slots ?? [preview.harvest_slot])}`}
        </span>
      </div>
      {preview.description ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{preview.description}</p>
      ) : null}
    </div>
  );
}

function SignInCard({ productId, available }: { productId: number; available: boolean }) {
  const [busy, setBusy] = useState(false);
  async function signIn() {
    setBusy(true);
    try {
      await startSzpLogin(`/p/${productId}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open Safe Zone Patrol", "error");
      setBusy(false);
    }
  }
  return (
    <Card className="border-primary/30">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold">{available ? "Sign in to order" : "Not on sale right now"}</p>
            <p className="text-sm text-muted-foreground">
              Use your Safe Zone Patrol account. You come straight back here to choose quantity, delivery and payment.
            </p>
          </div>
        </div>
        <Button size="lg" className="w-full" onClick={signIn} disabled={busy}>
          {busy ? "Opening Safe Zone Patrol…" : "Continue with Safe Zone Patrol"}
        </Button>
      </CardContent>
    </Card>
  );
}

function OrderForm({ product }: { product: Product }) {
  const { user } = useAuth();
  const offer = product.offer ?? {
    delivery_options: product.delivery_options,
    payment_methods: product.payment_methods,
    limited: false,
    card: false,
  };
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const step = product.unit === "kg" || product.unit === "lb" ? 0.5 : 1;
  const [qty, setQty] = useState(product.min_qty);
  const [shipment, setShipment] = useState<DeliveryOption>(offer.delivery_options[0] ?? "mdtms");
  const [payment, setPayment] = useState<PaymentType | null>(null);
  const firstDay = product.harvest_date && product.harvest_date > today() ? product.harvest_date : today();
  const [date, setDate] = useState(firstDay);
  // The buyer picks one of the seller's time slots.
  const slots = buyerSlots(product.time_slots ?? [product.harvest_slot]);
  const [slot, setSlot] = useState<TimeSlot>(slots.includes("anytime") ? "anytime" : slots[0]);
  const [address, setAddress] = useState(user?.address ?? "");
  const [lat, setLat] = useState<number | null>(user?.lat ?? null);
  const [lng, setLng] = useState<number | null>(user?.lng ?? null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<Order | null>(null);

  useEffect(() => {
    getMdtmsSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  const payments = useMemo(
    () => offer.payment_methods.filter((p) => shipment === "mdtms" || !DRIVER_PAYMENT_TYPES.includes(p)),
    [offer.payment_methods, shipment],
  );
  const byCard = payment === "online" && offer.card;
  const payWhen = shipment === "pickup" ? "once the seller has accepted" : "once every driver has confirmed";
  useEffect(() => {
    if (payment && !payments.includes(payment)) setPayment(null);
  }, [payment, payments]);

  const total = Math.round((product.price ?? 0) * qty * 100) / 100;
  // One delivery takes at most MAX_PACKAGES of the seller's shipping boxes.
  const boxHolds =
    product.box_length_in && product.box_width_in && product.box_height_in ? product.box_capacity : null;
  const deliveryMost = boxHolds ? Math.round(MAX_PACKAGES * boxHolds * 1000) / 1000 : null;
  const deliveryCaps = shipment === "mdtms" && deliveryMost != null && deliveryMost < product.stock_qty;
  const most = deliveryCaps ? deliveryMost : product.stock_qty;
  const overDelivery = deliveryCaps && qty > deliveryMost;
  const qtyOk = qty >= product.min_qty && qty <= most;
  const placeOk = shipment === "pickup" || (lat != null && lng != null && address.trim() !== "");
  const ready = qtyOk && placeOk && payment != null && Boolean(date);

  function changeQty(next: number) {
    const rounded = Math.round(next * 1000) / 1000;
    setQty(Math.min(most, Math.max(product.min_qty, rounded)));
  }

  async function send() {
    if (!payment) return;
    setError("");
    setBusy(true);
    try {
      const order = await orderFromProduct({
        product_id: product.id,
        quantity: qty,
        payment_type: payment,
        shipment_method: shipment,
        delivery_date: date,
        delivery_slot: slot,
        ...(shipment === "mdtms" ? { destination_address: address, destination_lat: lat, destination_lng: lng } : {}),
        notes: notes.trim() || undefined,
      });
      setPlaced(order);
      showToast("Order sent to the seller", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the order");
    } finally {
      setBusy(false);
    }
  }

  if (placed) {
    return (
      <Card className="border-primary/40">
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <PackageCheck className="h-7 w-7" />
          </div>
          <div>
            <p className="text-lg font-semibold">Order #{placed.id} sent</p>
            <p className="text-sm text-muted-foreground">
              {product.seller_company || product.seller_name} will accept it soon.{" "}
              {placed.card_payment ? `You pay by card ${payWhen}. ` : ""}We will notify you at each step.
            </p>
          </div>
          <Link
            href={`/purchases/${placed.id}`}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Track this order
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-card-lg">
      <CardContent className="space-y-6 p-5 sm:p-6">
        <div className="space-y-2">
          <Label>Quantity ({UNIT_LABELS[product.unit]})</Label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeQty(qty - step)}
              disabled={qty <= product.min_qty}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border hover:bg-muted disabled:opacity-40"
              aria-label="Less"
            >
              <Minus className="h-4 w-4" />
            </button>
            <Input
              type="number"
              min={product.min_qty}
              max={most}
              step={step}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              onBlur={() => changeQty(qty)}
              className="w-24 text-center"
              aria-label="Quantity"
            />
            <button
              type="button"
              onClick={() => changeQty(qty + step)}
              disabled={qty >= most}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border hover:bg-muted disabled:opacity-40"
              aria-label="More"
            >
              <Plus className="h-4 w-4" />
            </button>
            <span className="text-sm text-muted-foreground">
              {product.min_qty > 1 ? `min ${product.min_qty} · ` : ""}
              {quantityLabel(product.stock_qty, product.unit)} left
            </span>
          </div>
          {deliveryCaps ? (
            <p className={cn("text-xs", overDelivery ? "text-red-700 dark:text-red-300" : "text-muted-foreground")}>
              Up to {quantityLabel(deliveryMost, product.unit)} per delivery ({MAX_PACKAGES} of the seller&apos;s boxes).
              {overDelivery ? " Order less, or choose Pick-up if the seller offers it." : ""}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Shipment</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {offer.delivery_options.map((option) => {
              const active = shipment === option;
              const Icon = option === "mdtms" ? Truck : Store;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setShipment(option)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-primary" />
                    {option === "pickup" ? "Pick up from the seller" : DELIVERY_OPTION_LABELS[option]}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {option === "mdtms"
                      ? "Drivers hand it on zone by zone to your door."
                      : product.pickup_address || "At the seller's pickup point."}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {offer.limited ? (
          <p className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
            This seller only offers pick-up, paid in cash, right now.
          </p>
        ) : null}

        {shipment === "mdtms" ? (
          <div className="space-y-2">
            <Label>Deliver to</Label>
            <AddressSearchInput
              value={address}
              onChange={setAddress}
              onPick={(place) => {
                setAddress(place.label);
                setLat(place.lat);
                setLng(place.lng);
              }}
              placeholder="Search your delivery address"
            />
            <PinPickerMap
              lat={lat}
              lng={lng}
              fallback={product.pickup_lat != null && product.pickup_lng != null ? { lat: product.pickup_lat, lng: product.pickup_lng } : undefined}
              onPick={(a, b) => {
                setLat(Math.round(a * 1e6) / 1e6);
                setLng(Math.round(b * 1e6) / 1e6);
              }}
            />
          </div>
        ) : (
          <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Collect it at {product.pickup_address || "the seller's pickup point"}.
          </p>
        )}

        <div className="space-y-4">
          <div className="space-y-2 sm:max-w-[220px]">
            <Label htmlFor="order-date">{shipment === "pickup" ? "Pick-up date" : "Delivery date"}</Label>
            <Input id="order-date" type="date" min={firstDay} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Time slot</Label>
            {slots.length < TIME_SLOTS.length ? (
              <p className="text-xs text-muted-foreground">The seller offers these times.</p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              {slots.map((s) => (
                <ChoiceChip key={s} active={slot === s} onClick={() => setSlot(s)}>
                  {slotLabel(s, settings)}
                </ChoiceChip>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Payment</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {payments.map((type) => {
              const active = payment === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPayment(type)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {active ? <CheckCircle2 className="h-4 w-4 text-primary" /> : <Circle className="h-4 w-4 text-muted-foreground/60" />}
                    {type === "online" && offer.card ? "Card" : PAYMENT_TYPE_LABELS[type]}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {type === "online" && offer.card ? `Pay here by card ${payWhen}.` : PAYMENT_TYPE_HINTS[type]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="order-notes">Notes for the seller (optional)</Label>
          <Textarea
            id="order-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            className="min-h-[72px]"
            placeholder="Gate code, ripeness, anything they should know"
          />
        </div>

        <div className="space-y-2 rounded-2xl bg-muted/60 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {quantityLabel(qty, product.unit)} × {money(product.price)}
            </span>
            <span className="font-semibold">{money(total)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>{shipment === "mdtms" ? "Delivery fee" : "Pick-up"}</span>
            <span>{shipment === "mdtms" ? "Set when the route is chosen" : "Free"}</span>
          </div>
          {byCard ? (
            <p className="border-t border-border pt-2 text-xs text-muted-foreground">
              You see the full price before you pay, with {shipment === "mdtms" ? "the delivery and " : ""}the service fee.
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>
        ) : null}

        <Button size="lg" className="w-full" onClick={send} disabled={!ready || busy}>
          {busy ? "Sending…" : `Send order · ${money(total)}`}
        </Button>
        {!ready ? (
          <p className="text-center text-xs text-muted-foreground">
            {!qtyOk
              ? overDelivery
                ? `One delivery takes up to ${quantityLabel(deliveryMost, product.unit)}.`
                : "Choose a quantity within the stock."
              : !placeOk
                ? "Pin your delivery address."
                : payment == null
                  ? "Choose how you will pay."
                  : "Choose a date."}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
