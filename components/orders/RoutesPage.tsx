"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Clock, Loader2, MapPin, Package, Route as RouteIcon, XCircle, type LucideIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { DriverAnswersCard } from "@/components/orders/DriverAnswersCard";
import { FindRoutesStep } from "@/components/orders/FindRoutesStep";
import { OrderStatusBadges } from "@/components/orders/OrderStatusBadges";
import { ShipmentThumb } from "@/components/orders/ShipmentCards";
import { listOrders } from "@/lib/api";
import { getShipmentEntityLabels, shipmentRef } from "@/lib/entityLabels";
import { sellerStage, type SellerStage } from "@/lib/orderJourney";
import { showToast } from "@/lib/toast";
import { cn, formatDate } from "@/lib/utils";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import type { Order } from "@/types";
import { RouteCostComparison } from "@/components/orders/RouteCostComparison";
import { OrderPossibleRoutes } from "@/components/orders/OrderPossibleRoutes";

/** Orders that still need a route come first, then those whose drivers are answering, then the rest. */
const PLANNING_ORDER: Record<SellerStage, number> = {
  route: 0,
  drivers: 1,
  accept: 2,
  pickup_ready: 3,
  moving: 4,
  collection: 5,
  done: 6,
  closed: 7,
};

export function RoutesPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const isSender = user?.role === "sender" || user?.role === "admin";
  const isDriver = user?.role === "driver";
  const isReceiver = user?.role === "receiver" || user?.role === "admin";
  const entity = getShipmentEntityLabels();
  const entityLabel = entity.lowercase;

  const [orders, setOrders] = useState<Order[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const hasOrdersRef = useRef(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [costRefreshKey, setCostRefreshKey] = useState(0);
  const [highlightedZoneIds, setHighlightedZoneIds] = useState<number[] | null>(
    null,
  );
  const [highlightedPurpose, setHighlightedPurpose] = useState<
    "payment" | "goods" | null
  >(null);

  const isAwaitingConnect = (order: Order) => order.tracking_status === "AWAITING_CONNECT";
  const isRejected = (order: Order) =>
    order.tracking_status === "REJECTED" || order.tracking_status === "CANCELLED";

  const refresh = useCallback(async (silent = false) => {
    if (!silent && !hasOrdersRef.current) {
      setInitialLoading(true);
    }
    try {
      const data = await listOrders();
      setOrders(data);
      hasOrdersRef.current = data.length > 0;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : `Failed to load ${entityLabel}s`,
        "error"
      );
    } finally {
      setInitialLoading(false);
    }
  }, [entityLabel]);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  // Pick-up orders need no route. The rest are listed by what they still need.
  const planned = useMemo(
    () =>
      orders
        .filter((order) => order.shipping_method !== "pickup")
        .sort((a, b) => PLANNING_ORDER[sellerStage(a)] - PLANNING_ORDER[sellerStage(b)]),
    [orders]
  );

  // Deep-link: /routes?orderId=5
  useEffect(() => {
    const raw = searchParams.get("orderId");
    if (!raw) return;
    const id = Number(raw);
    if (Number.isFinite(id)) setSelectedOrderId(id);
  }, [searchParams]);

  // Auto-select the first order (the first one that needs a route) when none is chosen yet.
  useEffect(() => {
    if (selectedOrderId != null || planned.length === 0) return;
    setSelectedOrderId(planned[0].id);
  }, [planned, selectedOrderId]);

  // Clear map highlight when switching shipments.
  useEffect(() => {
    setHighlightedZoneIds(null);
    setHighlightedPurpose(null);
  }, [selectedOrderId]);

  const selectedOrder = useMemo(
    () =>
      selectedOrderId == null ? null : planned.find((o) => o.id === selectedOrderId) ?? null,
    [selectedOrderId, planned]
  );
  const selectedStage = selectedOrder ? sellerStage(selectedOrder) : null;
  // Driver answers matter while the route is being found and its drivers confirm.
  const planning = selectedStage === "route" || selectedStage === "drivers";
  // Where the person deals with the order itself: the seller's order page or the buyer's purchase.
  const orderHref = (order: Order) =>
    isSender ? `/orders/${order.id}` : user?.role === "receiver" ? `/purchases/${order.id}` : null;

  // After a search or a driver answer: fresh costs, answers and order stages.
  const afterPlanningChange = useCallback(() => {
    setCostRefreshKey((k) => k + 1);
    void refresh(true);
  }, [refresh]);

  const selectedIsPff = isPffPaymentMethod(selectedOrder?.payment_method);
  const showPaymentMap =
    selectedIsPff && (isReceiver || isDriver);
  const showGoodsMap =
    !selectedIsPff || isSender || isDriver;

  const showMessage = useCallback((text: string, type: "success" | "error" = "success") => {
    showToast(text, type);
  }, []);

  function handleHighlightRoute(
    zoneIds: number[] | null,
    purpose?: "payment" | "goods" | null,
  ) {
    setHighlightedZoneIds(zoneIds);
    setHighlightedPurpose(zoneIds ? purpose ?? null : null);
  }

  function mapPreview(purpose?: "payment" | "goods") {
    if (!selectedOrder || isAwaitingConnect(selectedOrder)) return null;
    const activeHighlight =
      purpose == null || highlightedPurpose == null
        ? highlightedZoneIds
        : highlightedPurpose === purpose
          ? highlightedZoneIds
          : null;
    return (
      <OrderPossibleRoutes
        order={selectedOrder}
        refreshSignal={costRefreshKey}
        onMessage={showMessage}
        hidePathList
        purpose={purpose}
        highlightedZoneIds={activeHighlight}
        onClearHighlight={() => {
          setHighlightedZoneIds(null);
          setHighlightedPurpose(null);
        }}
      />
    );
  }

  function selectOrder(order: Order) {
    setSelectedOrderId(order.id);
  }

  return (
    <>
      <div className="px-6 pb-8">
        <div className="grid gap-4 lg:grid-cols-[minmax(18rem,20rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(24rem,28rem)_minmax(0,1fr)]">
          {/* Left: shipment list — single column with its own scroll */}
          <Card className="flex w-full min-w-0 shrink-0 flex-col overflow-hidden self-start lg:sticky lg:top-0 lg:max-h-[calc(100vh-5rem)]">
            <CardHeader className="shrink-0 pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <RouteIcon className="h-4 w-4" />
                Shipments
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {isDriver ? "Pick a shipment to quote." : "Pick a shipment to compare routes."}
              </p>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-y-auto pb-4">
              {initialLoading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading {entityLabel}s…
                </div>
              ) : planned.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">No {entityLabel}s to route yet.</p>
                  {isSender && (
                    <Link
                      href="/orders"
                      className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                    >
                      <Package className="h-4 w-4" />
                      View shipments on Orders
                    </Link>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {planned.map((order) => {
                    const isSelected = selectedOrderId === order.id;
                    const counterparty = isSender
                      ? order.receiver_name
                      : isDriver
                        ? `${order.sender_name} → ${order.receiver_name}`
                        : order.sender_name;
                    return (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => selectOrder(order)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "border-border hover:border-primary/40 hover:bg-muted/40"
                        )}
                      >
                        <ShipmentThumb order={order} className="h-12 w-12 sm:h-12 sm:w-12" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{order.product?.name ?? shipmentRef(order.id)}</p>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {shipmentRef(order.id)} · {isSender ? `to ${counterparty}` : isDriver ? counterparty : `from ${counterparty}`}
                              </p>
                            </div>
                            <OrderStatusBadges order={order} compact />
                          </div>
                          <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                            <p className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                              <span className="line-clamp-1">{order.sender_address || "—"}</span>
                            </p>
                            <p className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                              <span className="line-clamp-1">{order.destination_address || "—"}</span>
                            </p>
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted-foreground">{formatDate(order.created_at)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right: find a route, driver answers, then the map and cost comparison — top aligns with left card */}
          <div className="min-w-0 self-start space-y-3">
            {selectedOrder ? <OrderLine order={selectedOrder} href={orderHref(selectedOrder)} /> : null}

            {selectedOrder ? (
              isRejected(selectedOrder) ? (
                <RoutesNotice
                  icon={XCircle}
                  tone="danger"
                  title={selectedOrder.tracking_status === "CANCELLED" ? "This order was cancelled" : "The seller turned this order down"}
                >
                  {selectedOrder.cancel_reason ? `Reason: ${selectedOrder.cancel_reason}` : "There are no routes to compare."}
                </RoutesNotice>
              ) : isAwaitingConnect(selectedOrder) ? (
                <RoutesNotice icon={Clock} title={isSender ? "Accept this order first" : "Waiting for the seller"}>
                  {isSender
                    ? "Accept it on the order page, then come back here to find a route."
                    : "Routes appear once the seller accepts this order."}
                  {isSender ? (
                    <div className="mt-3">
                      <Link
                        href={`/orders/${selectedOrder.id}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                      >
                        Open the order <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : null}
                </RoutesNotice>
              ) : (
                // One key for the whole block, so another order starts fresh.
                <Fragment key={selectedOrder.id}>
                  {isSender && selectedStage === "route" ? (
                    <FindRoutesStep order={selectedOrder} onSearched={afterPlanningChange} />
                  ) : null}
                  {isSender && planning ? (
                    <DriverAnswersCard
                      orderId={selectedOrder.id}
                      refreshSignal={costRefreshKey}
                      onChanged={afterPlanningChange}
                    />
                  ) : null}
                  <RouteCostComparison
                    orderId={selectedOrder.id}
                    order={selectedOrder}
                    onOrderUpdated={(updated) => {
                      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
                    }}
                    onRouteSelectionChanged={() => void refresh(true)}
                    traceSelectedRoute={selectedStage !== "route"}
                    refreshSignal={costRefreshKey}
                    onMessage={showMessage}
                    onHighlightRoute={handleHighlightRoute}
                    highlightedZoneIds={highlightedZoneIds}
                    paymentMapSlot={
                      selectedIsPff && showPaymentMap
                        ? mapPreview("payment")
                        : undefined
                    }
                    goodsMapSlot={
                      selectedIsPff && showGoodsMap
                        ? mapPreview("goods")
                        : undefined
                    }
                    mapSlot={
                      !selectedIsPff && showGoodsMap
                        ? mapPreview()
                        : undefined
                    }
                  />
                </Fragment>
              )
            ) : !initialLoading && planned.length > 0 ? (
              <RoutesNotice icon={RouteIcon} title={`Pick ${entity.indefiniteArticle} ${entityLabel}`}>
                Choose one on the left to compare its routes, drivers and costs.
              </RoutesNotice>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/** The picked order above its routes, with the way back to the order itself. */
function OrderLine({ order, href }: { order: Order; href: string | null }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
      <p className="min-w-0 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{order.product?.name ?? shipmentRef(order.id)}</span>
        {order.product?.name ? ` · ${shipmentRef(order.id)}` : ""}
        {order.delivery_date ? ` · Wanted ${shortDate(order.delivery_date)}, ${slotText(order.delivery_slot).toLowerCase()}` : ""}
      </p>
      {href ? (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Open order <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

/** A message in the right-hand pane: an icon, a title and a line or two of text. */
function RoutesNotice({
  icon: Icon,
  title,
  tone = "brand",
  children,
}: {
  icon: LucideIcon;
  title: string;
  tone?: "brand" | "danger";
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center px-6 py-10 text-center">
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl",
            tone === "danger" ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <p className="mt-3 font-semibold">{title}</p>
        <div className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  );
}
