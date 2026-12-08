"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, MapPin, Package, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { money } from "@/lib/mdtmsLabels";
import { shipmentRef } from "@/lib/entityLabels";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import { formatDate } from "@/lib/utils";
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
import { OrderStepInstruction } from "@/components/orders/OrderStepInstruction";
import { RoleBasedMapView } from "@/components/orders/RoleBasedMapView";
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
import type { OrderInstructionRole } from "@/lib/orderStepInstructions";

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

  const mapHeight = useShipmentMapHeight();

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
  const routeConfirmed =
    order.route_selection_status === "confirmed" ||
    confirmation?.selection_status === "confirmed";
  const bothRoutesConfirmed = isPffTrackingRouteConfirmed(
    isPff,
    routeSelections,
    routeConfirmed
  );

  const chainSegments = trackingConfirmation?.segments ?? [];
  const instructionOrder = {
    ...order,
    tracking_status: trackingStatus || order.tracking_status,
    pickup_ready_at: pickupReadyAt ?? order.pickup_ready_at,
  };

  const product = order.product ?? null;
  const shownStatus = isRejected
    ? order.tracking_status === "CANCELLED"
      ? "CANCELLED"
      : "REJECTED"
    : trackingStatus || order.tracking_status;
  const pill = trackingStatusPill(shownStatus);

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
          <ShipmentThumb order={order} />
          <div className="min-w-0 flex-1">
            <h2 id="order-detail-title" className="truncate text-lg font-semibold">
              {product?.name ?? shipmentRef(order.id)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {product ? `${productLine(order)} · ${shipmentRef(order.id)}` : counterpartyLabel}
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
              <OrderStepInstruction
                order={instructionOrder}
                role={viewerRole}
                closedTitle={isRejected ? "This shipment request was turned down" : undefined}
                className="shadow-card"
              />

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
              <ShipmentFactsCard
                order={order}
                pickupTime={pickupReadyAt || order.pickup_ready_at}
                estimatedDelivery={estimatedDeliveryText(order)}
                firstDriver={firstDriverName(chainSegments)}
              />
              <PeopleCard order={order} />
              <AddressesCard order={order} />
              <RouteCard order={order} closed={isRejected} />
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
