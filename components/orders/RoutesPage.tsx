"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock, Loader2, MapPin, Package, Route as RouteIcon, XCircle, type LucideIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderStatusBadges } from "@/components/orders/OrderStatusBadges";
import { ShipmentThumb } from "@/components/orders/ShipmentCards";
import { connectOrder, listOrders, rejectOrder } from "@/lib/api";
import { getShipmentEntityLabels, shipmentRef } from "@/lib/entityLabels";
import { showToast } from "@/lib/toast";
import { cn, formatDate } from "@/lib/utils";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import type { Order } from "@/types";
import { RouteCostComparison } from "@/components/orders/RouteCostComparison";
import { OrderPossibleRoutes } from "@/components/orders/OrderPossibleRoutes";
import { InquiryReviewPanel } from "@/components/orders/InquiryReviewPanel";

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
  const [connecting, setConnecting] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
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

  // Deep-link: /routes?orderId=5
  useEffect(() => {
    const raw = searchParams.get("orderId");
    if (!raw) return;
    const id = Number(raw);
    if (Number.isFinite(id)) setSelectedOrderId(id);
  }, [searchParams]);

  // Auto-select the first order when none is chosen yet.
  useEffect(() => {
    if (selectedOrderId != null || orders.length === 0) return;
    setSelectedOrderId(orders[0].id);
  }, [orders, selectedOrderId]);

  // Clear map highlight when switching shipments.
  useEffect(() => {
    setHighlightedZoneIds(null);
    setHighlightedPurpose(null);
  }, [selectedOrderId]);

  const selectedOrder = useMemo(
    () =>
      selectedOrderId == null ? null : orders.find((o) => o.id === selectedOrderId) ?? null,
    [selectedOrderId, orders]
  );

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
    if (isSender && isAwaitingConnect(order)) {
      setReviewModalOpen(true);
    } else {
      setReviewModalOpen(false);
    }
  }

  function closeReviewModal() {
    if (connecting != null || rejecting != null) return;
    setReviewModalOpen(false);
  }

  async function handleConnect(order: Order) {
    setConnecting(order.id);
    try {
      const { route_recalc_warning, ...updated } = await connectOrder(order.id);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setReviewModalOpen(false);
      setCostRefreshKey((k) => k + 1);
      showToast("Shipment connected. Compare routes below.", "success");
      if (route_recalc_warning) {
        showToast(route_recalc_warning, "error");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to connect shipment", "error");
    } finally {
      setConnecting(null);
    }
  }

  async function handleReject(order: Order, reason: string) {
    setRejecting(order.id);
    try {
      const updated = await rejectOrder(order.id, reason);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setReviewModalOpen(false);
      showToast("Shipment request rejected.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to reject shipment", "error");
      throw err;
    } finally {
      setRejecting(null);
    }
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
              ) : orders.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">No {entityLabel}s yet.</p>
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
                  {orders.map((order) => {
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

          {/* Right: announce + map + cost comparison — top aligns with left card */}
          <div className="min-w-0 self-start space-y-3">
            <InquiryReviewPanel
              open={reviewModalOpen && selectedOrder != null && isAwaitingConnect(selectedOrder)}
              order={selectedOrder}
              canAct={isSender}
              accepting={selectedOrder != null && connecting === selectedOrder.id}
              rejecting={selectedOrder != null && rejecting === selectedOrder.id}
              onClose={closeReviewModal}
              onAccept={() => selectedOrder && void handleConnect(selectedOrder)}
              onReject={(reason) =>
                selectedOrder ? handleReject(selectedOrder, reason) : Promise.resolve()
              }
            />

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
                    ? "Accept this order to see the routes drivers can take."
                    : "Routes appear once the seller accepts this order."}
                  {isSender ? (
                    <Button size="sm" className="mt-3" onClick={() => setReviewModalOpen(true)}>
                      Review order
                    </Button>
                  ) : null}
                </RoutesNotice>
              ) : (
                <>
                  <RouteCostComparison
                    orderId={selectedOrder.id}
                    order={selectedOrder}
                    onOrderUpdated={(updated) => {
                      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
                    }}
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
                </>
              )
            ) : !initialLoading && orders.length > 0 ? (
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
