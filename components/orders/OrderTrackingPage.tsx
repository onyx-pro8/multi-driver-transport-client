"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Loader2, MapPin } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeliveryStatusStepper } from "@/components/orders/DeliveryStatusStepper";
import { RoleBasedMapView } from "@/components/orders/RoleBasedMapView";
import { RouteConfirmationStatusPanel } from "@/components/orders/ConfirmationPanel";
import { OrderProgressBar } from "@/components/orders/SegmentTimeline";
import { RouteStatusBadge } from "@/components/orders/RouteStatusBadge";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import {
  AddressesCard,
  estimatedDeliveryText,
  firstDriverName,
  PeopleCard,
  productLine,
  RouteCard,
  ShipmentFactsCard,
  ShipmentThumb,
  useShipmentMapHeight,
} from "@/components/orders/ShipmentCards";
import { money } from "@/lib/mdtmsLabels";
import {
  getOrderById,
  getOrderTrackingStatus,
  getReceiverOrderView,
  getRouteConfirmationStatus,
  getRouteSelections,
  getSelectedRoute,
  getSenderOrderView,
} from "@/lib/api";
import { orderTrackingBackLink } from "@/lib/orderTrackingPaths";
import { canTrackOrder } from "@/components/orders/TrackOrderLink";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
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

interface Props {
  orderId: number;
  /** Transporter workspace uses confirmations back link instead of orders. */
  audience?: "default" | "transporter";
}

export function OrderTrackingPage({ orderId, audience = "default" }: Props) {
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>("CONFIRMED");
  const [pickupReadyAt, setPickupReadyAt] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<RouteConfirmationStatus | null>(null);
  const [paymentConfirmation, setPaymentConfirmation] =
    useState<RouteConfirmationStatus | null>(null);
  const [goodsConfirmation, setGoodsConfirmation] =
    useState<RouteConfirmationStatus | null>(null);
  const [routeSelections, setRouteSelections] = useState<PffRouteSelections | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderLoaded, setOrderLoaded] = useState(false);
  const hasLoadedRef = useRef(false);
  const routeIdRef = useRef<number | null>(null);
  const pffRouteIdsRef = useRef<{ payment?: number; goods?: number }>({});
  const mapHeight = useShipmentMapHeight();

  const loadPffConfirmations = useCallback(async () => {
    const selections = await getRouteSelections(orderId);
    setRouteSelections(selections);
    pffRouteIdsRef.current = {
      payment: selections.payment?.selected_route_id,
      goods: selections.goods?.selected_route_id,
    };

    let payConf: RouteConfirmationStatus | null = null;
    let goodsConf: RouteConfirmationStatus | null = null;

    if (selections.payment?.selected_route_id) {
      try {
        payConf = await getRouteConfirmationStatus(selections.payment.selected_route_id);
      } catch {
        payConf = null;
      }
    }
    if (selections.goods?.selected_route_id) {
      try {
        goodsConf = await getRouteConfirmationStatus(selections.goods.selected_route_id);
      } catch {
        goodsConf = null;
      }
    }

    setPaymentConfirmation(payConf);
    setGoodsConfirmation(goodsConf);
    setConfirmation(goodsConf ?? payConf);
    routeIdRef.current = goodsConf?.route_id ?? payConf?.route_id ?? null;
  }, [orderId]);

  const loadConfirmationContext = useCallback(async () => {
    const role = user?.role;
    const currentOrder = order;

    if (currentOrder && isPffPaymentMethod(currentOrder.payment_method)) {
      await loadPffConfirmations();
      return;
    }

    if (role === "sender" || role === "admin") {
      const view = await getSenderOrderView(orderId);
      setConfirmation(view.confirmation);
      routeIdRef.current = view.confirmation?.route_id ?? null;
    } else if (role === "receiver") {
      const view = await getReceiverOrderView(orderId);
      setConfirmation(view.confirmation);
      routeIdRef.current = view.confirmation?.route_id ?? null;
    } else {
      setConfirmation(null);
      routeIdRef.current = null;
    }

    setPaymentConfirmation(null);
    setGoodsConfirmation(null);
    setRouteSelections(null);
    pffRouteIdsRef.current = {};

    if (!routeIdRef.current) {
      try {
        const selection = await getSelectedRoute(orderId);
        routeIdRef.current = selection.selected_route_id;
        const status = await getRouteConfirmationStatus(selection.selected_route_id);
        setConfirmation(status);
      } catch {
        routeIdRef.current = null;
      }
    }
  }, [orderId, user?.role, order, loadPffConfirmations]);

  const refreshPffConfirmations = useCallback(async () => {
    const { payment, goods } = pffRouteIdsRef.current;
    if (payment) {
      try {
        const status = await getRouteConfirmationStatus(payment);
        setPaymentConfirmation(status);
      } catch {
        // Keep last good data.
      }
    }
    if (goods) {
      try {
        const status = await getRouteConfirmationStatus(goods);
        setGoodsConfirmation(status);
        setConfirmation(status);
      } catch {
        // Keep last good data.
      }
    }
  }, []);

  const pollLiveData = useCallback(async () => {
    if (!hasLoadedRef.current) return;
    setRefreshing(true);
    try {
      const tracking = await getOrderTrackingStatus(orderId);
      setTrackingStatus(tracking.tracking_status);
      setPickupReadyAt(tracking.pickup_ready_at);
      if (pffRouteIdsRef.current.payment || pffRouteIdsRef.current.goods) {
        await refreshPffConfirmations();
      } else if (routeIdRef.current) {
        const status = await getRouteConfirmationStatus(routeIdRef.current);
        setConfirmation(status);
      }
    } catch {
      // Keep last good data during background refresh.
    } finally {
      setRefreshing(false);
    }
  }, [orderId, refreshPffConfirmations]);

  useEffect(() => {
    hasLoadedRef.current = false;
    routeIdRef.current = null;
    pffRouteIdsRef.current = {};
    setOrderLoaded(false);
    setInitialLoading(true);
    setError(null);
    setPaymentConfirmation(null);
    setGoodsConfirmation(null);
    setRouteSelections(null);

    void (async () => {
      try {
        const o = await getOrderById(orderId);
        setOrder(o);
        hasLoadedRef.current = true;
        setOrderLoaded(true);
        const tracking = await getOrderTrackingStatus(orderId);
        setTrackingStatus(tracking.tracking_status);
        setPickupReadyAt(tracking.pickup_ready_at);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load tracking data");
      } finally {
        setInitialLoading(false);
      }
    })();
  }, [orderId]);

  useEffect(() => {
    if (!orderLoaded || !user?.role) return;
    void loadConfirmationContext();
  }, [orderLoaded, user?.role, loadConfirmationContext]);

  useEffect(() => {
    if (!hasLoadedRef.current) return;
    const id = setInterval(() => {
      void pollLiveData();
    }, 15000);
    return () => clearInterval(id);
  }, [orderId, pollLiveData]);

  const isPff = isPffPaymentMethod(order?.payment_method);
  const mergedSegments = useMemo(
    () => mergePffTrackingSegments(paymentConfirmation, goodsConfirmation),
    [paymentConfirmation, goodsConfirmation]
  );
  const trackingConfirmation = useMemo((): RouteConfirmationStatus | null => {
    if (!isPff) return confirmation;
    if (!paymentConfirmation && !goodsConfirmation) return null;
    const base = goodsConfirmation ?? paymentConfirmation!;
    return {
      ...base,
      segments: mergedSegments,
    };
  }, [isPff, confirmation, paymentConfirmation, goodsConfirmation, mergedSegments]);

  if (initialLoading) {
    return (
      <div className="px-6 pb-8 flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading order tracking…
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="px-6 pb-8 text-center py-12 text-sm text-red-600 dark:text-red-400">
        {error ?? "Order not found"}
      </div>
    );
  }

  const role = user?.role ?? "sender";
  const backLink =
    audience === "transporter"
      ? orderTrackingBackLink("driver")
      : orderTrackingBackLink(role);

  if (!canTrackOrder(order)) {
    return (
      <div className="px-6 pb-8 space-y-4">
        <Link
          href={backLink.href}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLink.label}
        </Link>
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="text-sm font-medium">Tracking is not available</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {order.tracking_status === "REJECTED"
                ? "This shipment was rejected and can no longer be tracked."
                : order.route_selection_status === "rejected"
                  ? "The selected route was rejected by a driver. Open the Routes page to choose another route before tracking can continue."
                  : "This shipment is not ready for tracking yet."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const routeConfirmed =
    order.route_selection_status === "confirmed" ||
    confirmation?.selection_status === "confirmed";
  const bothRoutesConfirmed = isPffTrackingRouteConfirmed(isPff, routeSelections, routeConfirmed);
  // Once drivers are confirmed, the header shows where the delivery is, not the route's approval.
  const deliveryPill = trackingStatusPill(trackingStatus);

  const product = order.product ?? null;
  const deliveryStarted = bothRoutesConfirmed || (!isPff && routeConfirmed);
  const chainSegments = trackingConfirmation?.segments ?? [];

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      {audience === "transporter" ? (
        <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/transporter/confirmations" className="hover:text-foreground">
            My shipments
          </Link>
          <span aria-hidden>/</span>
          <span className="text-foreground">Order #{order.id}</span>
          <span aria-hidden>/</span>
          <span className="text-foreground font-medium">Tracking</span>
        </nav>
      ) : (
        <Link
          href={backLink.href}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLink.label}
        </Link>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {/* What is being delivered, where it is in the journey and its value */}
          <Card>
            <CardContent className="flex flex-wrap items-start gap-4 p-5">
              <ShipmentThumb order={order} />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold">{product?.name ?? `Order #${order.id}`}</p>
                <p className="text-sm text-muted-foreground">
                  {product ? `${productLine(order)} · Order #${order.id}` : `Order #${order.id}`}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {order.sender_address} → {order.destination_address}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2">
                  {refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                  {deliveryStarted ? (
                    <StatusPill tone={deliveryPill.tone} dot>
                      {deliveryPill.label}
                    </StatusPill>
                  ) : isPff ? (
                    <>
                      {paymentConfirmation && <RouteStatusBadge status={paymentConfirmation.selection_status} />}
                      {goodsConfirmation && <RouteStatusBadge status={goodsConfirmation.selection_status} />}
                    </>
                  ) : (
                    confirmation && <RouteStatusBadge status={confirmation.selection_status} />
                  )}
                </div>
                {product?.goods_total != null ? <p className="text-lg font-bold">{money(product.goods_total)}</p> : null}
                {deliveryStarted && order.shipping_method !== "pickup" ? (
                  <Link
                    href={`/track?order=${order.id}`}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted"
                  >
                    Track deliveries <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Delivery progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-4 pt-3 sm:p-5 sm:pt-3">
              <DeliveryStatusStepper
                trackingStatus={trackingStatus}
                pickupReadyAt={pickupReadyAt ?? order.pickup_ready_at}
                goodsReadyAt={order.goods_ready_at}
                routeConfirmed={routeConfirmed}
                bothRoutesConfirmed={bothRoutesConfirmed}
                isPff={isPff}
                segments={isPff ? mergedSegments : confirmation?.segments}
                order={order}
                viewerRole={role}
                className="rounded-none border-0 bg-transparent p-0"
              />
              {!isPff && confirmation && confirmation.selection_status !== "confirmed" && (
                <OrderProgressBar percent={confirmation.progress_percent} label="Route confirmation progress" />
              )}
              {isPff && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {paymentConfirmation && paymentConfirmation.selection_status !== "confirmed" && (
                    <OrderProgressBar
                      percent={paymentConfirmation.progress_percent}
                      label={`${PFF_PAYMENT_ROUTE_TITLE} confirmation`}
                    />
                  )}
                  {goodsConfirmation && goodsConfirmation.selection_status !== "confirmed" && (
                    <OrderProgressBar
                      percent={goodsConfirmation.progress_percent}
                      label={`${PFF_GOODS_ROUTE_TITLE} confirmation`}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>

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
                role={role === "driver" ? "driver" : role === "receiver" ? "receiver" : "sender"}
                mapHeight={mapHeight}
              />
            </CardContent>
          </Card>

          {isPff && (paymentConfirmation || goodsConfirmation) ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {paymentConfirmation && (
                <Card>
                  <CardHeader>
                    <CardTitle>{PFF_PAYMENT_ROUTE_TITLE}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 pt-3">
                    <RouteConfirmationStatusPanel confirmation={paymentConfirmation} />
                  </CardContent>
                </Card>
              )}
              {goodsConfirmation && (
                <Card>
                  <CardHeader>
                    <CardTitle>{PFF_GOODS_ROUTE_TITLE}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 pt-3">
                    <RouteConfirmationStatusPanel confirmation={goodsConfirmation} />
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            confirmation && (
              <Card>
                <CardHeader>
                  <CardTitle>Drivers on this route</CardTitle>
                </CardHeader>
                <CardContent className="p-5 pt-3">
                  <RouteConfirmationStatusPanel confirmation={confirmation} />
                </CardContent>
              </Card>
            )
          )}
        </div>

        <aside className="grid min-w-0 content-start items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
          <ShipmentFactsCard
            order={order}
            pickupTime={pickupReadyAt ?? order.pickup_ready_at}
            estimatedDelivery={estimatedDeliveryText(order)}
            firstDriver={firstDriverName(chainSegments)}
          />
          <PeopleCard order={order} />
          <AddressesCard order={order} />
          <RouteCard order={order} />
        </aside>
      </div>
    </div>
  );
}
