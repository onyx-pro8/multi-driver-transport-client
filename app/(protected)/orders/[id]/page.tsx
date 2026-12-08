"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Navigation,
  PackageCheck,
  Phone,
  Route as RouteIcon,
  Search,
  Store,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { AdminOrderPanel, DeletedOrderBanner } from "@/components/admin/AdminOrderPanel";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { DriverAnswersCard } from "@/components/orders/DriverAnswersCard";
import { OrderPitstopCard } from "@/components/pitstop/OrderPitstopCard";
import { PaymentCard } from "@/components/orders/PaymentCard";
import { RateDeliveryCard } from "@/components/ratings/RateDeliveryCard";
import { OrderFact, OrderJourneySteps } from "@/components/orders/OrderJourneySteps";
import { OrderPossibleRoutes } from "@/components/orders/OrderPossibleRoutes";
import { OrderRouteCard } from "@/components/orders/OrderRouteCard";
import { RouteCostComparison } from "@/components/orders/RouteCostComparison";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductCover } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { connectOrder, getOrderById, rejectOrder, updateOrderTrackingStatus } from "@/lib/api";
import { cancelOrder, markOrderCollected, markReadyForCollection, requestOrderRoutes } from "@/lib/mdtmsApi";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { canCancelOrder, sellerJourney, sellerStage, type SellerStage } from "@/lib/orderJourney";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import { showToast } from "@/lib/toast";
import type { Order } from "@/types";
import type { ExtensionAsk } from "@/types/inbox";
import type { ProductCategory, ProductUnit, Temperature } from "@/types/mdtms";

/** Seller "Process Order": accept, find and choose a route, then mark the pickup ready. */
export default function SellerOrderPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const { user } = useAuth();
  const backHref = user?.role === "admin" ? "/admin/orders" : "/orders";

  const load = useCallback(async () => {
    try {
      setOrder(await getOrderById(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the order");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <RoleGuard allow={["sender", "admin"]}>
      <DashboardShell
        title={order?.product?.name || (order ? `Order #${order.id}` : "Order")}
        subtitle={order ? `Order #${order.id} from ${order.receiver_name || "a buyer"}` : "Loading…"}
      >
        <div className="px-4 pb-4 sm:px-6">
          <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Orders
          </Link>
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {order ? <ProcessOrder order={order} onChange={setOrder} reload={load} /> : null}
        {!order && !error ? <div className="mx-6 h-96 animate-pulse rounded-2xl bg-muted" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}

type Busy = "accept" | "reject" | "routes" | "ready" | "collect" | "cancel" | null;

function ProcessOrder({ order, onChange, reload }: { order: Order; onChange: (o: Order) => void; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState<Busy>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [routesKey, setRoutesKey] = useState(0);
  const [highlight, setHighlight] = useState<number[] | null>(null);
  const [zoneMapOpen, setZoneMapOpen] = useState(false);
  const [lastSearch, setLastSearch] = useState<LastSearch | null>(null);
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const stage = sellerStage(order);
  const journey = sellerJourney(order);
  const pill = trackingStatusPill(order.tracking_status);
  const product = order.product;
  const pickup = order.shipping_method === "pickup";
  const isPff = isPffPaymentMethod(order.payment_method);
  const showRoutes = !pickup && ["route", "drivers", "pickup_ready", "moving"].includes(stage);
  // Once a route is chosen the Route card is the map; the zone map folds away until asked for.
  const choosing = stage === "route";
  const zoneMapShown = choosing || zoneMapOpen;

  async function run(kind: Exclude<Busy, null>, action: () => Promise<void>) {
    setBusy(kind);
    try {
      await action();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(null);
    }
  }

  const accept = () =>
    run("accept", async () => {
      const { route_recalc_warning, ...updated } = await connectOrder(order.id);
      onChange(updated as Order);
      setRoutesKey((k) => k + 1);
      showToast(pickup ? "Order accepted. Pack it for the buyer." : "Order accepted. Now find a route.", "success");
      if (route_recalc_warning) showToast(route_recalc_warning, "info");
    });

  const reject = () =>
    run("reject", async () => {
      onChange(await rejectOrder(order.id, reason.trim() || undefined));
      setRejecting(false);
      showToast("Order turned down. The buyer has been told.", "success");
    });

  const findRoutes = () =>
    run("routes", async () => {
      const result = await requestOrderRoutes(order.id);
      const routes = result.comparison.routes.length + (result.comparison.goods_routes?.length ?? 0);
      setLastSearch({
        sent: result.cost_requests_sent,
        waiting: result.cost_requests_waiting,
        routes,
        extension: result.extension,
      });
      setRoutesKey((k) => k + 1);
      showToast(
        routes === 0
          ? result.extension?.status === "asked"
            ? `No driver route reaches the buyer yet. We asked ${result.extension.driver_name ?? "a nearby driver"} to cover the gap.`
            : "No driver route reaches the buyer yet."
          : result.cost_requests_sent > 0
            ? `Found ${routes} route${routes === 1 ? "" : "s"}. Asked ${result.cost_requests_sent} driver${result.cost_requests_sent === 1 ? "" : "s"} for a price.`
            : `Found ${routes} route${routes === 1 ? "" : "s"}.`,
        routes === 0 ? "info" : "success",
      );
    });

  const pickupReady = () =>
    run("ready", async () => {
      await updateOrderTrackingStatus(order.id, "PICKUP_AVAILABLE");
      await reload();
      showToast("Pickup ready. The first driver has been told.", "success");
    });

  const readyToCollect = () =>
    run("ready", async () => {
      onChange(await markReadyForCollection(order.id));
      showToast("The buyer has been told the item is ready.", "success");
    });

  const handedOver = () =>
    run("collect", async () => {
      onChange(await markOrderCollected(order.id));
      showToast("Marked as collected.", "success");
    });

  const cancel = () => {
    const why = window.prompt("Why are you cancelling? The buyer will see this.", "");
    if (why === null) return;
    void run("cancel", async () => {
      onChange(await cancelOrder(order.id, why));
      showToast("Order cancelled. The stock is back on the listing.", "success");
    });
  };

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-6">
        {isAdmin ? <DeletedOrderBanner order={order} onChange={onChange} /> : null}
        <Card>
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">
              <ProductCover url={product?.image_url} category={(product?.category ?? "miscellaneous") as ProductCategory} alt="" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{product?.name ?? order.package_description ?? `Order #${order.id}`}</p>
              <p className="text-sm text-muted-foreground">
                {product ? `${quantityLabel(product.quantity, product.unit as ProductUnit)} × ${money(product.unit_price)}` : order.dimensions}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {order.temperature ? <TemperatureBadge temperature={order.temperature as Temperature} /> : null}
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  {pickup ? <Store className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
                  {pickup ? "Buyer picks up" : "MDTMS delivery"}
                </span>
              </div>
            </div>
            <div className="text-right">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
              {product ? <p className="mt-2 text-xl font-bold">{money(product.goods_total)}</p> : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Process order</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 p-5">
            <OrderJourneySteps
              journey={journey}
              closedTitle={order.tracking_status === "CANCELLED" ? "This order was cancelled" : "You turned this order down"}
              closedReason={order.cancel_reason}
            />
            <NextStep
              stage={stage}
              order={order}
              pickup={pickup}
              isPff={isPff}
              busy={busy}
              rejecting={rejecting}
              reason={reason}
              lastSearch={lastSearch}
              onReason={setReason}
              onAccept={accept}
              onStartReject={() => setRejecting(true)}
              onCancelReject={() => setRejecting(false)}
              onReject={reject}
              onFindRoutes={findRoutes}
              onPickupReady={pickupReady}
              onReadyToCollect={readyToCollect}
              onHandedOver={handedOver}
            />
          </CardContent>
        </Card>

        {!pickup && !choosing ? <OrderRouteCard orderId={order.id} refreshSignal={`${order.updated_at ?? ""}-${routesKey}`} /> : null}

        {order.tracking_status === "DELIVERED" && !pickup ? <RateDeliveryCard orderId={order.id} /> : null}

        {!pickup && stage !== "accept" && stage !== "closed" ? (
          <DriverAnswersCard
            orderId={order.id}
            refreshSignal={routesKey}
            onChanged={() => {
              setRoutesKey((k) => k + 1);
              void reload();
            }}
          />
        ) : null}

        {!pickup && order.selected_route_id ? <OrderPitstopCard orderId={order.id} /> : null}

        {showRoutes ? (
          <RouteCostComparison
            orderId={order.id}
            order={order}
            refreshSignal={routesKey}
            onOrderUpdated={onChange}
            onRouteSelectionChanged={() => void reload()}
            onMessage={(text, type) => showToast(text, type ?? "success")}
            onHighlightRoute={(ids, _purpose, auto) => {
              setHighlight(ids);
              if (ids && !auto) setZoneMapOpen(true);
            }}
            highlightedZoneIds={highlight}
            traceSelectedRoute={!choosing}
            mapSlot={
              zoneMapShown ? (
                <div className="space-y-2">
                  {!choosing ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setZoneMapOpen(false)}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        Hide zones and connection points
                      </button>
                    </div>
                  ) : null}
                  <OrderPossibleRoutes
                    order={order}
                    refreshSignal={routesKey}
                    onMessage={(text, type) => showToast(text, type ?? "success")}
                    hidePathList
                    simple
                    highlightedZoneIds={highlight}
                    onClearHighlight={() => setHighlight(null)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setZoneMapOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <MapIcon className="h-4 w-4" /> Driver zones and connection points along the routes
                  </span>
                  <span className="font-medium text-primary">Show</span>
                </button>
              )
            }
          />
        ) : null}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        {isAdmin ? <AdminOrderPanel order={order} onChange={onChange} /> : null}
        <Card>
          <CardContent className="space-y-4 p-5">
            <p className="font-semibold">Buyer</p>
            <OrderFact icon={User} label="Name" value={order.receiver_name || "—"} />
            {order.receiver_phone ? (
              <OrderFact icon={Phone} label="Phone" value={<a href={`tel:${order.receiver_phone}`} className="hover:underline">{order.receiver_phone}</a>} />
            ) : null}
            <OrderFact
              icon={CalendarDays}
              label={pickup ? "Collects on" : "Wants it on"}
              value={`${shortDate(order.delivery_date)} · ${slotText(order.delivery_slot)}`}
            />
            <OrderFact icon={MapPin} label={pickup ? "Collects at" : "Deliver to"} value={(pickup ? order.sender_address : order.destination_address) || "—"} />
            {order.notes ? <OrderFact icon={MessageSquare} label="Notes" value={order.notes} /> : null}
          </CardContent>
        </Card>

        <PaymentCard orderId={order.id} audience="seller" key={`pay-${order.updated_at ?? ""}`} />

        {stage !== "closed" && stage !== "done" ? (
          <Card>
            <CardContent className="grid gap-2 p-5">
              {!pickup && order.selected_route_id ? (
                <Link
                  href={`/orders/${order.id}/tracking`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <Navigation className="h-4 w-4" /> Follow the drivers
                </Link>
              ) : null}
              {canCancelOrder(order) ? (
                <Button variant="outline" onClick={cancel} disabled={busy !== null}>
                  <XCircle className="h-4 w-4" /> {busy === "cancel" ? "Cancelling…" : "Cancel order"}
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Every driver has confirmed. To cancel now, contact the System Admin.</p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}

function NextStep(props: {
  stage: SellerStage;
  order: Order;
  pickup: boolean;
  isPff: boolean;
  busy: Busy;
  rejecting: boolean;
  reason: string;
  lastSearch: LastSearch | null;
  onReason: (v: string) => void;
  onAccept: () => void;
  onStartReject: () => void;
  onCancelReject: () => void;
  onReject: () => void;
  onFindRoutes: () => void;
  onPickupReady: () => void;
  onReadyToCollect: () => void;
  onHandedOver: () => void;
}) {
  const { stage, order, pickup, isPff, busy } = props;

  if (stage === "accept") {
    return (
      <StepBox icon={Clock} title={`${order.receiver_name || "A buyer"} sent this order`}>
        <p>Accepting takes the quantity off your listing{pickup ? "." : " and lets you look for drivers."}</p>
        {props.rejecting ? (
          <div className="mt-3 space-y-2">
            <Textarea
              value={props.reason}
              onChange={(e) => props.onReason(e.target.value)}
              placeholder="Why can't you take it? The buyer will see this. (optional)"
              rows={2}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={props.onReject} disabled={busy !== null}>
                {busy === "reject" ? "Turning down…" : "Turn down order"}
              </Button>
              <Button variant="ghost" onClick={props.onCancelReject} disabled={busy !== null}>
                Back
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={props.onAccept} disabled={busy !== null}>
              <Check className="h-4 w-4" /> {busy === "accept" ? "Accepting…" : "Accept order"}
            </Button>
            <Button variant="outline" onClick={props.onStartReject} disabled={busy !== null}>
              <XCircle className="h-4 w-4" /> Reject
            </Button>
          </div>
        )}
      </StepBox>
    );
  }

  if (stage === "collection") {
    const ready = order.tracking_status === "PICKUP_AVAILABLE";
    return (
      <StepBox icon={Store} title={ready ? "Waiting for the buyer to collect" : "Pack the order for the buyer"}>
        <p>
          {ready
            ? "The buyer knows it is ready. Mark it collected when you hand it over."
            : `The buyer collects it on ${shortDate(order.delivery_date)} (${slotText(order.delivery_slot).toLowerCase()}).`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ready ? (
            <Button onClick={props.onHandedOver} disabled={busy !== null}>
              <PackageCheck className="h-4 w-4" /> {busy === "collect" ? "Saving…" : "Handed over"}
            </Button>
          ) : (
            <Button onClick={props.onReadyToCollect} disabled={busy !== null}>
              <PackageCheck className="h-4 w-4" /> {busy === "ready" ? "Saving…" : "Ready to collect"}
            </Button>
          )}
        </div>
      </StepBox>
    );
  }

  if (stage === "route") {
    const search = props.lastSearch;
    return (
      <StepBox icon={RouteIcon} title="Find a route">
        <p>
          Search for drivers who carry {order.temperature ? `${order.temperature} ` : ""}goods of this size in the{" "}
          {slotText(order.delivery_slot).toLowerCase()} slot. Drivers without a set price are asked for one.
        </p>
        {search ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Last search: {search.routes} route{search.routes === 1 ? "" : "s"}
            {search.waiting > 0 ? `, ${search.waiting} price${search.waiting === 1 ? "" : "s"} still to come from drivers` : ""}.
          </p>
        ) : null}
        {search && search.routes === 0 && search.extension ? (
          <p className="mt-2 rounded-lg bg-card px-3 py-2 text-xs text-foreground ring-1 ring-inset ring-border">
            {search.extension.status === "asked" || search.extension.status === "waiting"
              ? `No route reaches the buyer. ${search.extension.driver_name ?? "A driver next to the gap"} has been asked to extend their segment. You will get a notification when they answer.`
              : search.extension.status === "exhausted"
                ? "No route reaches the buyer, and the drivers on both sides of the gap said no. Try again later or cancel the order."
                : "No route reaches the buyer, and no driver is close enough to ask."}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={props.onFindRoutes} disabled={busy !== null}>
            <Search className="h-4 w-4" /> {busy === "routes" ? "Searching…" : search ? "Search again" : "Find routes"}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Then pick a route below. Its drivers are asked to confirm.</p>
      </StepBox>
    );
  }

  if (stage === "drivers") {
    return (
      <StepBox icon={Truck} title="Waiting for the drivers">
        <p>
          Each driver on the route has been asked to confirm. If one says no or does not answer in time, the next route
          without them is offered automatically.
        </p>
      </StepBox>
    );
  }

  if (stage === "pickup_ready") {
    const waitingForPayment = isPff && order.tracking_status !== "PAYMENT_DELIVERED";
    return (
      <StepBox icon={CheckCircle2} title="Every driver confirmed">
        <p>
          {waitingForPayment
            ? "The buyer pays a driver first. Mark the goods ready once the payment reaches you."
            : "Pack the order and mark it ready. The first driver is told to collect it."}
        </p>
        {waitingForPayment ? null : (
          <div className="mt-3">
            <Button onClick={props.onPickupReady} disabled={busy !== null}>
              <PackageCheck className="h-4 w-4" /> {busy === "ready" ? "Saving…" : "Pickup ready"}
            </Button>
          </div>
        )}
      </StepBox>
    );
  }

  if (stage === "moving") {
    return (
      <StepBox icon={Truck} title="On the way">
        <p>The drivers are carrying the order to the buyer. Follow each hand-off on the tracking map.</p>
      </StepBox>
    );
  }

  if (stage === "done") {
    return (
      <StepBox icon={CheckCircle2} title={pickup ? "Collected" : "Delivered"}>
        <p>This order is complete.</p>
      </StepBox>
    );
  }

  return null;
}

interface LastSearch {
  sent: number;
  waiting: number;
  routes: number;
  extension: ExtensionAsk | null;
}

function StepBox({ icon: Icon, title, children }: { icon: typeof Clock; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-muted-foreground">
          <p className="mb-0.5 font-semibold text-foreground">{title}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
