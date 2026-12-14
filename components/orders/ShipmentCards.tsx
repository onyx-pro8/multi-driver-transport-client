"use client";

import { useEffect, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Package,
  Route as RouteIcon,
  Store,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { OrderFact } from "@/components/orders/OrderJourneySteps";
import { RouteStatusBadge } from "@/components/orders/RouteStatusBadge";
import { ProductCover } from "@/components/products/productUi";
import { Card, CardContent } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/StatusPill";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { formatPackageDimensions, formatPackageWeight } from "@/lib/orderWorkflow";
import { isPffPaymentMethod, paymentMethodLabel } from "@/lib/paymentFlow";
import { PFF_GOODS_ROUTE_TITLE, PFF_PAYMENT_ROUTE_TITLE } from "@/lib/pffTracking";
import { PACKAGE_TYPE_LABELS, type PackageType } from "@/lib/pricing";
import { cn, formatDate } from "@/lib/utils";
import type { Order } from "@/types";
import type { ProductCategory, ProductUnit } from "@/types/mdtms";

/** Map height for a shipment's live map: tall on tablets and desktops, shorter on phones. */
export const SHIPMENT_MAP_HEIGHT_WIDE = 560;
export const SHIPMENT_MAP_HEIGHT_NARROW = 420;

export function useShipmentMapHeight(): number {
  const [height, setHeight] = useState(SHIPMENT_MAP_HEIGHT_WIDE);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const update = () => setHeight(wide.matches ? SHIPMENT_MAP_HEIGHT_WIDE : SHIPMENT_MAP_HEIGHT_NARROW);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);
  return height;
}

/** When the buyer can expect it: the route's schedule, or a rough guess from the distance. */
export function estimatedDeliveryText(order: Order): string {
  if (order.route_schedule_at != null) return formatDate(order.route_schedule_at);
  if (order.selected_route_total_distance_km != null) {
    return `~${Math.max(1, Math.ceil(order.selected_route_total_distance_km / 80))} day(s) (est.)`;
  }
  return "—";
}

/** The driver of the first leg, from a route's segments. */
export function firstDriverName(
  segments: { segment_index: number; transporter_name?: string | null }[]
): string | null {
  return segments.find((s) => s.segment_index === 0)?.transporter_name ?? segments[0]?.transporter_name ?? null;
}

/** The product's photo, or a package icon when the order has no product. */
export function ShipmentThumb({ order, className }: { order: Order; className?: string }) {
  const product = order.product ?? null;
  return (
    <div className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted sm:h-16 sm:w-16", className)}>
      {product ? (
        <ProductCover
          url={product.image_url}
          category={(product.category ?? "miscellaneous") as ProductCategory}
          alt=""
          sizes="64px"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
          <Package className="h-6 w-6" />
        </div>
      )}
    </div>
  );
}

/** "8 boxes × $6.00", or an empty string when the order has no product. */
export function productLine(order: Order): string {
  const product = order.product;
  if (!product) return "";
  return `${quantityLabel(product.quantity, product.unit as ProductUnit)}${
    product.unit_price != null ? ` × ${money(product.unit_price)}` : ""
  }`;
}

export function ShipmentFactsCard({
  order,
  pickupTime,
  estimatedDelivery,
  firstDriver,
}: {
  order: Order;
  pickupTime: string | null | undefined;
  estimatedDelivery: string;
  firstDriver: string | null;
}) {
  const pickup = order.shipping_method === "pickup";
  const packageCount = order.packages?.length ?? 0;
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <p className="font-semibold">Shipment</p>
        <OrderFact icon={CalendarClock} label="Pickup time" value={pickupTime ? formatDate(pickupTime) : "Not set yet"} />
        {order.delivery_date ? (
          <OrderFact
            icon={CalendarDays}
            label={pickup ? "Buyer collects on" : "Buyer wants it on"}
            value={`${shortDate(order.delivery_date)} · ${slotText(order.delivery_slot)}`}
          />
        ) : null}
        <OrderFact icon={Clock} label="Estimated delivery" value={estimatedDelivery} />
        <OrderFact icon={Truck} label="First driver" value={firstDriver ?? "Not assigned yet"} />
        <OrderFact
          icon={pickup ? Store : Navigation}
          label="Shipping"
          value={
            pickup
              ? "Buyer picks up from the seller"
              : order.shipping_method === "mdtms"
                ? "MDTMS delivery"
                : order.shipping_method || "—"
          }
        />
        <OrderFact icon={Wallet} label="Payment" value={paymentMethodLabel(order.payment_method, order.card_payment)} />
        <OrderFact
          icon={Package}
          label="Package"
          value={
            packageCount > 1 ? (
              `${formatPackageWeight(order)} · ${packageCount} packages`
            ) : (
              <>
                {formatPackageWeight(order)}
                {order.package_type
                  ? ` · ${PACKAGE_TYPE_LABELS[order.package_type as PackageType] ?? capitalize(order.package_type)}`
                  : ""}
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {formatPackageDimensions(order)}
                </span>
              </>
            )
          }
        />
        {order.goods_ready_at ? (
          <OrderFact icon={CheckCircle2} label="Goods ready" value={formatDate(order.goods_ready_at)} />
        ) : null}
        {order.payment_pickup_notified_at ? (
          <OrderFact icon={BellRing} label="Payment pickup notified" value={formatDate(order.payment_pickup_notified_at)} />
        ) : null}
      </CardContent>
    </Card>
  );
}

export function PeopleCard({ order }: { order: Order }) {
  const sourceExtra =
    order.source_name?.trim() && order.source_name.trim() !== order.sender_name ? order.source_name.trim() : null;
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <p className="font-semibold">People</p>
        <OrderFact
          icon={Store}
          label="Seller"
          value={<PersonValue name={order.sender_name} phone={order.sender_phone} extra={sourceExtra} />}
        />
        <OrderFact icon={User} label="Buyer" value={<PersonValue name={order.receiver_name} phone={order.receiver_phone} />} />
      </CardContent>
    </Card>
  );
}

export function AddressesCard({ order }: { order: Order }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="mb-4 font-semibold">Addresses</p>
        <ol className="relative space-y-5 before:absolute before:bottom-6 before:left-[17px] before:top-6 before:w-px before:bg-border">
          <AddressStop label="From (pickup)" address={order.sender_address} billing={order.sender_billing_address} />
          <AddressStop
            label="To (destination)"
            address={order.destination_address}
            billing={order.receiver_billing_address}
            end
          />
        </ol>
      </CardContent>
    </Card>
  );
}

export function RouteCard({ order, closed = false }: { order: Order; closed?: boolean }) {
  const hasRoute = Boolean(order.selected_route_id || order.goods_selected_route_id || order.payment_selected_route_id);
  const isPff = isPffPaymentMethod(order.payment_method);
  const segments = order.selected_route_segments ?? [];
  const methodKm = order.selected_route_method_distance_km;
  const distanceText = [
    order.selected_route_total_distance_km != null
      ? `${formatDistanceKm(order.selected_route_total_distance_km)} in total`
      : null,
    methodKm?.land ? `land ${formatDistanceKm(methodKm.land)}` : null,
    methodKm?.sea ? `sea ${formatDistanceKm(methodKm.sea)}` : null,
    methodKm?.air ? `air ${formatDistanceKm(methodKm.air)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 font-semibold">
            <RouteIcon className="h-4 w-4 text-primary" />
            Route
          </p>
          {hasRoute && order.route_selection_status ? (
            <RouteStatusBadge status={order.route_selection_status} />
          ) : !closed ? (
            <StatusPill tone="neutral">Not selected</StatusPill>
          ) : null}
        </div>
        <div className="text-sm">
          <p className="font-medium">
            {hasRoute
              ? order.selected_route_label ||
                (order.selected_route_id ? `Route #${order.selected_route_id}` : "Route selected")
              : "No route selected yet"}
          </p>
          {hasRoute && distanceText ? <p className="mt-0.5 text-xs text-muted-foreground">{distanceText}</p> : null}
        </div>

        {isPff && (
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              {PFF_PAYMENT_ROUTE_TITLE}:{" "}
              <span className="font-medium text-foreground">
                {order.payment_selected_route_id
                  ? `#${order.payment_selected_route_id} · ${order.payment_route_selection_status ?? "pending"}`
                  : "Not selected"}
              </span>
            </p>
            <p>
              {PFF_GOODS_ROUTE_TITLE}:{" "}
              <span className="font-medium text-foreground">
                {order.goods_selected_route_id
                  ? `#${order.goods_selected_route_id} · ${order.goods_route_selection_status ?? "pending"}`
                  : "Not selected"}
              </span>
            </p>
          </div>
        )}

        {segments.length > 0 ? (
          <ol className="space-y-2">
            {segments.map((segment) => (
              <li
                key={`${segment.route_id}-${segment.segment_index}-${segment.transport_method}-${segment.from_label}-${segment.to_label}`}
                className="flex items-start gap-3 rounded-xl border border-border/70 px-3 py-2.5 text-sm"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {segment.segment_index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block break-words font-medium">
                    {segment.from_label} → {segment.to_label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {capitalize(segment.transport_method)} · {formatDistanceKm(segment.distance_km)}
                    {segment.route_purpose ? ` · ${segment.route_purpose}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : !hasRoute && !closed ? (
          <p className="text-xs text-muted-foreground">
            After the seller accepts this order, they compare routes and choose the drivers.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PersonValue({ name, phone, extra }: { name?: string | null; phone?: string | null; extra?: string | null }) {
  return (
    <>
      {name || "—"}
      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
        {phone ? (
          <a href={`tel:${phone}`} className="hover:underline">
            {phone}
          </a>
        ) : (
          "No phone"
        )}
        {extra ? ` · ${extra}` : ""}
      </span>
    </>
  );
}

function AddressStop({
  label,
  address,
  billing,
  end = false,
}: {
  label: string;
  address?: string | null;
  billing?: string | null;
  end?: boolean;
}) {
  return (
    <li className="relative flex items-start gap-3">
      <span
        className={cn(
          "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          end ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
        )}
      >
        <MapPin className="h-4 w-4" />
      </span>
      <span className="min-w-0 text-sm">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block break-words font-medium">{address || "—"}</span>
        {billing?.trim() && billing !== address ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">Billing: {billing}</span>
        ) : null}
      </span>
    </li>
  );
}

export function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

export function formatDistanceKm(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString()} km`;
}
