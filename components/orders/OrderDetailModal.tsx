"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Route as RouteIcon,
  Store,
  Truck,
  User,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { ProductCover } from "@/components/products/productUi";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { OrderFact } from "@/components/orders/OrderJourneySteps";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { PACKAGE_TYPE_LABELS, type PackageType } from "@/lib/pricing";
import { shipmentRef } from "@/lib/entityLabels";
import { paymentMethodLabel, isPffPaymentMethod } from "@/lib/paymentFlow";
import { cn, formatDate } from "@/lib/utils";
import {
  formatPackageDimensions,
  formatPackageWeight,
} from "@/lib/orderWorkflow";
import {
  getOrderTrackingStatus,
  getReceiverOrderView,
  getRouteConfirmationStatus,
  getRouteSelections,
  getSelectedRoute,
  getSenderOrderView,
} from "@/lib/api";
import {
  isPffTrackingRouteConfirmed,
  mergePffTrackingSegments,
  PFF_GOODS_ROUTE_TITLE,
  PFF_PAYMENT_ROUTE_TITLE,
} from "@/lib/pffTracking";
import type {
  Order,
  PffRouteSelections,
  RouteConfirmationStatus,
  TrackingStatus,
} from "@/types";
import { OrderPackageEditor } from "@/components/orders/OrderPackageEditor";
import { OrderDeliveryChainStatus } from "@/components/orders/OrderDeliveryChainStatus";
import { RoleBasedMapView } from "@/components/orders/RoleBasedMapView";
import { RouteStatusBadge } from "@/components/orders/RouteStatusBadge";
import { getOrderStepGuidance, type OrderInstructionRole } from "@/lib/orderStepInstructions";
import type { ProductCategory, ProductUnit } from "@/types/mdtms";

/** Map height in the shipment window, in pixels. */
const MAP_HEIGHT_WIDE = 560;
const MAP_HEIGHT_NARROW = 420;

interface Props {
  open: boolean;
  order: Order | null;
  canEditPackage: boolean;
  counterpartyLabel: string;
  viewerRole?: OrderInstructionRole | string;
  /** Transporter segment IDs to emphasize on the delivery chain / map. */
  highlightSegmentIds?: number[];
  onClose: () => void;
  onUpdated?: (order: Order) => void;
  onMessage?: (text: string, type?: "success" | "error") => void;
}

export function OrderDetailModal({
  open,
  order,
  canEditPackage,
  counterpartyLabel,
  viewerRole = "receiver",
  highlightSegmentIds = [],
  onClose,
  onUpdated,
  onMessage,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>("CONFIRMED");
  const [pickupReadyAt, setPickupReadyAt] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<RouteConfirmationStatus | null>(null);
  const [paymentConfirmation, setPaymentConfirmation] =
    useState<RouteConfirmationStatus | null>(null);
  const [goodsConfirmation, setGoodsConfirmation] =
    useState<RouteConfirmationStatus | null>(null);
  const [routeSelections, setRouteSelections] = useState<PffRouteSelections | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // A tall map on tablets and desktops; a shorter one on phones so the page still scrolls past it.
  const [mapHeight, setMapHeight] = useState(MAP_HEIGHT_WIDE);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const update = () => setMapHeight(wide.matches ? MAP_HEIGHT_WIDE : MAP_HEIGHT_NARROW);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const loadExtras = useCallback(
    async (current: Order) => {
      setLoadingExtras(true);
      try {
        const tracking = await getOrderTrackingStatus(current.id).catch(() => null);
        if (tracking) {
          setTrackingStatus(tracking.tracking_status);
          setPickupReadyAt(tracking.pickup_ready_at);
        } else {
          setTrackingStatus(current.tracking_status);
          setPickupReadyAt(current.pickup_ready_at ?? null);
        }

        if (isPffPaymentMethod(current.payment_method)) {
          const selections = await getRouteSelections(current.id).catch(() => null);
          setRouteSelections(selections);
          let payConf: RouteConfirmationStatus | null = null;
          let goodsConf: RouteConfirmationStatus | null = null;
          if (selections?.payment?.selected_route_id) {
            payConf = await getRouteConfirmationStatus(
              selections.payment.selected_route_id
            ).catch(() => null);
          }
          if (selections?.goods?.selected_route_id) {
            goodsConf = await getRouteConfirmationStatus(
              selections.goods.selected_route_id
            ).catch(() => null);
          }
          setPaymentConfirmation(payConf);
          setGoodsConfirmation(goodsConf);
          setConfirmation(goodsConf ?? payConf);
          return;
        }

        setRouteSelections(null);
        setPaymentConfirmation(null);
        setGoodsConfirmation(null);

        const role = viewerRole === "admin" ? "sender" : viewerRole;
        if (role === "sender") {
          const view = await getSenderOrderView(current.id).catch(() => null);
          if (view?.confirmation) {
            setConfirmation(view.confirmation);
            return;
          }
        } else if (role === "receiver") {
          const view = await getReceiverOrderView(current.id).catch(() => null);
          if (view?.confirmation) {
            setConfirmation(view.confirmation);
            return;
          }
        }

        if (current.selected_route_id) {
          const status = await getRouteConfirmationStatus(current.selected_route_id).catch(
            () => null
          );
          setConfirmation(status);
        } else {
          try {
            const selection = await getSelectedRoute(current.id);
            const status = await getRouteConfirmationStatus(selection.selected_route_id);
            setConfirmation(status);
          } catch {
            setConfirmation(null);
          }
        }
      } finally {
        setLoadingExtras(false);
      }
    },
    [viewerRole]
  );

  useEffect(() => {
    if (!open || !order) {
      setConfirmation(null);
      setPaymentConfirmation(null);
      setGoodsConfirmation(null);
      setRouteSelections(null);
      return;
    }
    void loadExtras(order);
  }, [open, order, loadExtras]);

  const isPff = isPffPaymentMethod(order?.payment_method);
  const mergedSegments = useMemo(
    () => mergePffTrackingSegments(paymentConfirmation, goodsConfirmation),
    [paymentConfirmation, goodsConfirmation]
  );
  const trackingConfirmation = useMemo((): RouteConfirmationStatus | null => {
    if (!isPff) return confirmation;
    if (!paymentConfirmation && !goodsConfirmation) return null;
    const base = goodsConfirmation ?? paymentConfirmation!;
    return { ...base, segments: mergedSegments };
  }, [isPff, confirmation, paymentConfirmation, goodsConfirmation, mergedSegments]);

  const mapRole =
    viewerRole === "driver"
      ? "driver"
      : viewerRole === "receiver"
        ? "receiver"
        : "sender";

  if (!open || !order || !mounted) return null;

  const isRejected = order.tracking_status === "REJECTED" || order.tracking_status === "CANCELLED";
  const hasRoute = Boolean(
    order.selected_route_id || order.goods_selected_route_id || order.payment_selected_route_id
  );
  const segments = order.selected_route_segments ?? [];
  const routeConfirmed =
    order.route_selection_status === "confirmed" ||
    confirmation?.selection_status === "confirmed";
  const bothRoutesConfirmed = isPffTrackingRouteConfirmed(
    isPff,
    routeSelections,
    routeConfirmed
  );

  const chainSegments = trackingConfirmation?.segments ?? [];
  const pickupTransporter =
    chainSegments.find((s) => s.segment_index === 0)?.transporter_name ??
    chainSegments[0]?.transporter_name ??
    null;

  const estimatedDelivery =
    order.route_schedule_at != null
      ? formatDate(order.route_schedule_at)
      : order.selected_route_total_distance_km != null
        ? `~${Math.max(1, Math.ceil(order.selected_route_total_distance_km / 80))} day(s) (est.)`
        : "—";

  const instructionOrder = {
    ...order,
    tracking_status: trackingStatus || order.tracking_status,
    pickup_ready_at: pickupReadyAt ?? order.pickup_ready_at,
  };

  const product = order.product ?? null;
  const pickup = order.shipping_method === "pickup";
  const shownStatus = isRejected
    ? order.tracking_status === "CANCELLED"
      ? "CANCELLED"
      : "REJECTED"
    : trackingStatus || order.tracking_status;
  const pill = trackingStatusPill(shownStatus);
  const guidance = getOrderStepGuidance(instructionOrder, viewerRole);
  const StepIcon = isRejected ? XCircle : shownStatus === "DELIVERED" ? CheckCircle2 : Clock;
  const pickupTime = pickupReadyAt || order.pickup_ready_at;
  const methodKm = order.selected_route_method_distance_km;
  const distanceText = [
    order.selected_route_total_distance_km != null ? `${formatDistanceKm(order.selected_route_total_distance_km)} in total` : null,
    methodKm?.land ? `land ${formatDistanceKm(methodKm.land)}` : null,
    methodKm?.sea ? `sea ${formatDistanceKm(methodKm.sea)}` : null,
    methodKm?.air ? `air ${formatDistanceKm(methodKm.air)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const sourceExtra =
    order.source_name?.trim() && order.source_name.trim() !== order.sender_name ? order.source_name.trim() : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-detail-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[min(96vh,1000px)] w-full max-w-[min(96vw,1280px)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-xl">
        {/* Header: what is being shipped, its status and its value */}
        <div className="flex items-start gap-4 border-b border-border bg-card px-4 py-4 sm:px-5">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted sm:h-16 sm:w-16">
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
          <div className="min-w-0 flex-1">
            <h2 id="order-detail-title" className="truncate text-lg font-semibold">
              {product?.name ?? shipmentRef(order.id)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {product
                ? `${quantityLabel(product.quantity, product.unit as ProductUnit)}${
                    product.unit_price != null ? ` × ${money(product.unit_price)}` : ""
                  } · ${shipmentRef(order.id)}`
                : counterpartyLabel}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {product ? `${counterpartyLabel} · ` : ""}Submitted {formatDate(order.submitted_at)}
              {order.updated_at ? ` · Updated ${formatDate(order.updated_at)}` : ""}
            </p>
            <div className="mt-2 flex items-center gap-3 sm:hidden">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
              {product?.goods_total != null ? <span className="font-bold">{money(product.goods_total)}</span> : null}
            </div>
          </div>
          <div className="flex shrink-0 items-start gap-3">
            <div className="hidden text-right sm:block">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
              {product?.goods_total != null ? (
                <p className="mt-1.5 text-lg font-bold">{money(product.goods_total)}</p>
              ) : null}
            </div>
            <Button type="button" variant="outline" size="sm" aria-label="Close" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-5">
              {/* Where the shipment is now and what happens next */}
              <div
                className={cn(
                  "rounded-2xl border p-4 shadow-card sm:p-5",
                  isRejected ? "border-danger/30 bg-danger/5" : "border-primary/25 bg-primary/5"
                )}
                role="region"
                aria-label="Where this shipment is now"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      isRejected ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"
                    )}
                  >
                    <StepIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">
                      {isRejected ? "This shipment request was turned down" : guidance.stepLabel}
                    </p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">{guidance.currentStatus}</p>
                    <p className="mt-3 border-t border-border/70 pt-3 leading-relaxed">
                      <span className="font-medium">Next: </span>
                      <span className="text-muted-foreground">{guidance.nextStatus}</span>
                    </p>
                    {guidance.waitingForYou ? (
                      <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 font-semibold text-amber-800 ring-1 ring-inset ring-amber-500/25 dark:text-amber-200">
                        <BellRing className="h-4 w-4 shrink-0" />
                        {guidance.waitingForYou}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              {loadingExtras ? (
                <Card>
                  <CardContent className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading delivery status…
                  </CardContent>
                </Card>
              ) : (
                <>
                  {chainSegments.length > 0 && (
                    <Card>
                      <CardContent className="space-y-3 overflow-visible p-4 sm:p-5">
                        <OrderDeliveryChainStatus
                          segments={chainSegments}
                          trackingStatus={trackingStatus}
                          pickupReadyAt={pickupReadyAt ?? order.pickup_ready_at}
                          goodsReadyAt={order.goods_ready_at}
                          paymentMethod={order.payment_method}
                          routeConfirmed={bothRoutesConfirmed || routeConfirmed}
                          senderLabel="Seller"
                          receiverLabel="Buyer"
                          highlightSegmentIds={highlightSegmentIds}
                        />
                        {isPff && (paymentConfirmation || goodsConfirmation) && (
                          <div className="grid gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                            {paymentConfirmation && (
                              <p>
                                {PFF_PAYMENT_ROUTE_TITLE}: {paymentConfirmation.progress_percent}% confirmed (
                                {paymentConfirmation.confirmed_count}/{paymentConfirmation.total_segments})
                              </p>
                            )}
                            {goodsConfirmation && (
                              <p>
                                {PFF_GOODS_ROUTE_TITLE}: {goodsConfirmation.progress_percent}% confirmed (
                                {goodsConfirmation.confirmed_count}/{goodsConfirmation.total_segments})
                              </p>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-primary" />
                        Live map
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
                      <RoleBasedMapView
                        order={order}
                        confirmation={trackingConfirmation}
                        trackingStatus={trackingStatus}
                        pickupReadyAt={pickupReadyAt ?? order.pickup_ready_at}
                        goodsReadyAt={order.goods_ready_at}
                        routeConfirmed={bothRoutesConfirmed || routeConfirmed}
                        role={mapRole}
                        showTimeline={false}
                        showSegmentCards={false}
                        emphasizeSegmentIds={highlightSegmentIds}
                        mapHeight={mapHeight}
                      />
                    </CardContent>
                  </Card>
                </>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" />
                    Packages
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-4 pt-3 sm:p-5 sm:pt-3">
                  {order.notes?.trim() ? (
                    <div className="rounded-xl bg-muted/50 px-3 py-2.5 text-sm">
                      <p className="text-xs text-muted-foreground">Notes</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{order.notes.trim()}</p>
                    </div>
                  ) : null}
                  <OrderPackageEditor
                    order={order}
                    canEdit={canEditPackage}
                    onUpdated={onUpdated}
                    onMessage={onMessage}
                  />
                </CardContent>
              </Card>
            </div>

            <aside className="grid min-w-0 content-start items-start gap-5 md:grid-cols-2 lg:grid-cols-1">
              <Card>
                <CardContent className="space-y-4 p-5">
                  <p className="font-semibold">Shipment</p>
                  <OrderFact
                    icon={CalendarClock}
                    label="Pickup time"
                    value={pickupTime ? formatDate(pickupTime) : "Not set yet"}
                  />
                  {order.delivery_date ? (
                    <OrderFact
                      icon={CalendarDays}
                      label={pickup ? "Buyer collects on" : "Buyer wants it on"}
                      value={`${shortDate(order.delivery_date)} · ${slotText(order.delivery_slot)}`}
                    />
                  ) : null}
                  <OrderFact icon={Clock} label="Estimated delivery" value={estimatedDelivery} />
                  <OrderFact icon={Truck} label="First driver" value={pickupTransporter ?? "Not assigned yet"} />
                  <OrderFact
                    icon={pickup ? Store : Navigation}
                    label="Shipping"
                    value={pickup ? "Buyer picks up from the seller" : order.shipping_method === "mdtms" ? "MDTMS delivery" : order.shipping_method || "—"}
                  />
                  <OrderFact icon={Wallet} label="Payment" value={paymentMethodLabel(order.payment_method)} />
                  <OrderFact
                    icon={Package}
                    label="Package"
                    value={
                      (order.packages?.length ?? 0) > 1 ? (
                        `${formatPackageWeight(order)} · ${order.packages!.length} packages`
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
                    <OrderFact
                      icon={BellRing}
                      label="Payment pickup notified"
                      value={formatDate(order.payment_pickup_notified_at)}
                    />
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4 p-5">
                  <p className="font-semibold">People</p>
                  <OrderFact
                    icon={Store}
                    label="Seller"
                    value={<PersonValue name={order.sender_name} phone={order.sender_phone} extra={sourceExtra} />}
                  />
                  <OrderFact
                    icon={User}
                    label="Buyer"
                    value={<PersonValue name={order.receiver_name} phone={order.receiver_phone} />}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="mb-4 font-semibold">Addresses</p>
                  <ol className="relative space-y-5 before:absolute before:bottom-6 before:left-[17px] before:top-6 before:w-px before:bg-border">
                    <AddressStop
                      label="From (pickup)"
                      address={order.sender_address}
                      billing={order.sender_billing_address}
                    />
                    <AddressStop
                      label="To (destination)"
                      address={order.destination_address}
                      billing={order.receiver_billing_address}
                      end
                    />
                  </ol>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex items-center gap-2 font-semibold">
                      <RouteIcon className="h-4 w-4 text-primary" />
                      Route
                    </p>
                    {hasRoute && order.route_selection_status ? (
                      <RouteStatusBadge status={order.route_selection_status} />
                    ) : !isRejected ? (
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
                    {hasRoute && distanceText ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">{distanceText}</p>
                    ) : null}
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
                  ) : !hasRoute && !isRejected ? (
                    <p className="text-xs text-muted-foreground">
                      After the seller accepts this order, they compare routes and choose the drivers.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>

        <div className="flex justify-end border-t border-border bg-card px-5 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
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

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function formatDistanceKm(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString()} km`;
}
