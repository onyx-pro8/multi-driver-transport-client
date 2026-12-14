"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  MessageSquare,
  Navigation,
  PackageCheck,
  Phone,
  Route as RouteIcon,
  Store,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { AdminOrderPanel, DeletedOrderBanner } from "@/components/admin/AdminOrderPanel";
import { OrderMoneyCard } from "@/components/admin/OrderMoneyCard";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { DriverAnswersCard } from "@/components/orders/DriverAnswersCard";
import { OrderPitstopCard } from "@/components/pitstop/OrderPitstopCard";
import { PaymentCard } from "@/components/orders/PaymentCard";
import { DeliveryCodeEntry } from "@/components/payments/DeliveryCode";
import { RateDeliveryCard } from "@/components/ratings/RateDeliveryCard";
import { OrderFact, OrderJourneySteps } from "@/components/orders/OrderJourneySteps";
import { OrderRouteCard } from "@/components/orders/OrderRouteCard";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductCover } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { connectOrder, getOrderById, rejectOrder, updateOrderTrackingStatus } from "@/lib/api";
import { cancelOrder, markOrderCollected, markReadyForCollection } from "@/lib/mdtmsApi";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { cancelBlockedReason, cardWaitReason, sellerJourney, sellerStage, type SellerStage } from "@/lib/orderJourney";
import { isPffPaymentMethod } from "@/lib/paymentFlow";
import { showToast } from "@/lib/toast";
import type { Order } from "@/types";
import type { ProductCategory, ProductUnit, Temperature } from "@/types/mdtms";

/** Seller "Process Order": accept, choose a route on the Routes page, then mark the pickup ready. */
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

type Busy = "accept" | "reject" | "ready" | "collect" | "cancel" | null;

function ProcessOrder({ order, onChange, reload }: { order: Order; onChange: (o: Order) => void; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState<Busy>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [routesKey, setRoutesKey] = useState(0);
  const [moneyChanges, setMoneyChanges] = useState(0);
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const stage = sellerStage(order);
  const journey = sellerJourney(order);
  const pill = trackingStatusPill(order.tracking_status);
  const product = order.product;
  const pickup = order.shipping_method === "pickup";
  const isPff = isPffPaymentMethod(order.payment_method);
  const paidByCard = Boolean(order.card_payment) && order.payment_status === "paid";
  const cancelBlocked = cancelBlockedReason(order, isAdmin ? "admin" : "seller");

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
      showToast(pickup ? "Order accepted. Pack it for the buyer." : "Order accepted. Now choose a route.", "success");
      if (route_recalc_warning) showToast(route_recalc_warning, "info");
    });

  const reject = () =>
    run("reject", async () => {
      onChange(await rejectOrder(order.id, reason.trim() || undefined));
      setRejecting(false);
      showToast("Order turned down. The buyer has been told.", "success");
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
    const why = window.prompt(
      `Why are you cancelling? The buyer will see this${paidByCard ? " and gets the payment back" : ""}.`,
      "",
    );
    if (why === null) return;
    void run("cancel", async () => {
      onChange(await cancelOrder(order.id, why));
      showToast(
        paidByCard
          ? "Order cancelled. The payment goes back to the buyer's card."
          : "Order cancelled. The stock is back on the listing.",
        "success",
      );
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
              onReason={setReason}
              onAccept={accept}
              onStartReject={() => setRejecting(true)}
              onCancelReject={() => setRejecting(false)}
              onReject={reject}
              onPickupReady={pickupReady}
              onReadyToCollect={readyToCollect}
              onHandedOver={handedOver}
              onDelivered={() => void reload()}
            />
          </CardContent>
        </Card>

        {isAdmin && order.card_payment ? (
          <OrderMoneyCard
            orderId={order.id}
            refreshSignal={order.updated_at ?? ""}
            onChanged={() => {
              setMoneyChanges((n) => n + 1);
              void reload();
            }}
          />
        ) : null}

        {!pickup && stage !== "route" ? (
          <OrderRouteCard
            orderId={order.id}
            refreshSignal={`${order.updated_at ?? ""}-${routesKey}`}
            costsHref={order.selected_route_id ? `/routes?orderId=${order.id}` : undefined}
          />
        ) : null}

        {order.tracking_status === "DELIVERED" && !pickup ? <RateDeliveryCard orderId={order.id} /> : null}

        {stage === "drivers" ? (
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

      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        {isAdmin ? <AdminOrderPanel order={order} moneyChanges={moneyChanges} onChange={onChange} /> : null}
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

        <PaymentCard
          orderId={order.id}
          audience={isAdmin ? "admin" : "seller"}
          pickup={pickup}
          cancelled={order.tracking_status === "CANCELLED"}
          key={`pay-${order.updated_at ?? ""}-${moneyChanges}`}
        />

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
              {!cancelBlocked ? (
                <Button variant="outline" onClick={cancel} disabled={busy !== null}>
                  <XCircle className="h-4 w-4" /> {busy === "cancel" ? "Cancelling…" : "Cancel order"}
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">{cancelBlocked}</p>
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
  onReason: (v: string) => void;
  onAccept: () => void;
  onStartReject: () => void;
  onCancelReject: () => void;
  onReject: () => void;
  onPickupReady: () => void;
  onReadyToCollect: () => void;
  onHandedOver: () => void;
  /** The seller closed a pick-up order with the buyer's code. */
  onDelivered: () => void;
}) {
  const { stage, order, pickup, isPff, busy } = props;
  const cardWait = cardWaitReason(order);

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

  if (cardWait && (stage === "collection" || stage === "pickup_ready")) {
    return (
      <StepBox icon={CreditCard} title={order.payment_status === "refunded" ? "The payment went back" : "Waiting for the buyer's payment"}>
        <p>{cardWait}</p>
      </StepBox>
    );
  }

  if (stage === "collection") {
    const ready = order.tracking_status === "PICKUP_AVAILABLE";
    if (ready && order.card_payment) {
      return (
        <StepBox icon={Store} title="Waiting for the buyer to collect">
          <p className="mb-3">The buyer has paid and knows it is ready.</p>
          <DeliveryCodeEntry orderId={order.id} onDelivered={props.onDelivered} />
        </StepBox>
      );
    }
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
    return (
      <StepBox icon={RouteIcon} title="Find a route">
        <p>
          On the Routes page, search for drivers who carry {order.temperature ? `${order.temperature} ` : ""}goods of this
          size in the {slotText(order.delivery_slot).toLowerCase()} slot, compare their prices and pick a route. Its
          drivers are then asked to confirm.
        </p>
        <div className="mt-3">
          <Link
            href={`/routes?orderId=${order.id}`}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            <RouteIcon className="h-4 w-4" /> Choose a route <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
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
