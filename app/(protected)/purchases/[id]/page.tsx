"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Check, MapPin, Navigation, Store, Truck, XCircle } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { OrderFact, OrderJourneySteps } from "@/components/orders/OrderJourneySteps";
import { OrderRouteCard } from "@/components/orders/OrderRouteCard";
import { OrderPitstopCard } from "@/components/pitstop/OrderPitstopCard";
import { PaymentCard } from "@/components/orders/PaymentCard";
import { RateDeliveryCard } from "@/components/ratings/RateDeliveryCard";
import { canTrackOrder } from "@/components/orders/TrackOrderLink";
import { ProductCover } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { getOrderById, updateOrderTrackingStatus } from "@/lib/api";
import { cancelOrder, markOrderCollected } from "@/lib/mdtmsApi";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { cancelBlockedReason, cardWaitReason, isOpenOrder, orderJourney } from "@/lib/orderJourney";
import { showToast } from "@/lib/toast";
import { canMarkDelivered } from "@/lib/trackingActions";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import type { ProductCategory, ProductUnit } from "@/types/mdtms";

export default function PurchaseDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    getOrderById(id)
      .then(setOrder)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the order"));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <RoleGuard allow={["receiver"]}>
      <DashboardShell title={order?.product?.name || (order ? `Order #${order.id}` : "Order")} subtitle={order ? `Order #${order.id}` : "Loading…"}>
        <div className="px-4 pb-4 sm:px-6">
          <Link href="/purchases" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> My purchases
          </Link>
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {order ? <PurchaseDetail order={order} onChange={setOrder} reload={load} /> : null}
        {!order && !error ? <div className="mx-6 h-96 animate-pulse rounded-2xl bg-muted" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}

function PurchaseDetail({ order, onChange, reload }: { order: Order; onChange: (o: Order) => void; reload: () => void }) {
  const [busy, setBusy] = useState<"cancel" | "collect" | null>(null);
  const journey = orderJourney(order);
  const pill = trackingStatusPill(order.tracking_status);
  const product = order.product;
  const pickup = order.shipping_method === "pickup";
  const collectable = pickup && ["CONFIRMED", "PICKUP_AVAILABLE"].includes(order.tracking_status) && !cardWaitReason(order);
  const cancelBlocked = cancelBlockedReason(order, "buyer");
  // On a phone the payment or the delivery code comes first while the buyer needs it.
  const payFirst = order.card_due || (order.card_payment && order.payment_status === "paid" && isOpenOrder(order));

  async function cancel() {
    const reason = window.prompt("Why are you cancelling? (optional)", "");
    if (reason === null) return;
    setBusy("cancel");
    try {
      onChange(await cancelOrder(order.id, reason));
      showToast("Order cancelled", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not cancel", "error");
    } finally {
      setBusy(null);
    }
  }

  /** Closing an order cannot be taken back, and with a card it releases the payment. */
  const haveGoods = () =>
    window.confirm(
      order.card_payment
        ? "Do you have your goods? Your payment is then passed on to the people who earned it."
        : "Do you have your goods? This closes the order.",
    );

  async function received() {
    if (!haveGoods()) return;
    setBusy("collect");
    try {
      await updateOrderTrackingStatus(order.id, "DELIVERED");
      reload();
      showToast("Enjoy! The order is closed.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update", "error");
    } finally {
      setBusy(null);
    }
  }

  async function collected() {
    if (order.card_payment && !haveGoods()) return;
    setBusy("collect");
    try {
      onChange(await markOrderCollected(order.id));
      showToast("Marked as collected", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">
              <ProductCover
                url={product?.image_url}
                category={(product?.category ?? "miscellaneous") as ProductCategory}
                alt=""
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{product?.name ?? order.package_description}</p>
              <p className="text-sm text-muted-foreground">
                {product ? `${quantityLabel(product.quantity, product.unit as ProductUnit)} × ${money(product.unit_price)}` : order.dimensions}
              </p>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <Store className="h-4 w-4" /> {order.source_name || order.sender_name}
              </p>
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
            <CardTitle>Tracking</CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <OrderJourneySteps
              journey={journey}
              closedTitle={journey.closed === "cancelled" ? "This order was cancelled" : "The seller turned this order down"}
              closedReason={order.cancel_reason}
            />
            {!journey.closed && !pickup && canTrackOrder(order) && order.selected_route_id ? (
              <Link
                href={`/orders/${order.id}/tracking`}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <Navigation className="h-4 w-4" /> Follow each driver on the map
              </Link>
            ) : null}
          </CardContent>
        </Card>

        {!pickup ? <OrderRouteCard orderId={order.id} refreshSignal={order.updated_at ?? ""} /> : null}

        {order.tracking_status === "DELIVERED" && !pickup ? <RateDeliveryCard orderId={order.id} /> : null}

        {!pickup && order.selected_route_id ? <OrderPitstopCard orderId={order.id} /> : null}

        <Card>
          <CardHeader>
            <CardTitle>{pickup ? "Pick-up" : "Delivery"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
            <OrderFact icon={pickup ? Store : Truck} label="Shipment" value={pickup ? "You pick it up from the seller" : "MDTMS drivers deliver it"} />
            <OrderFact
              icon={CalendarDays}
              label={pickup ? "Pick-up day" : "Delivery day"}
              value={`${shortDate(order.delivery_date)} · ${slotText(order.delivery_slot)}`}
            />
            <OrderFact icon={MapPin} label={pickup ? "Collect at" : "Deliver to"} value={order.destination_address || "—"} />
            {order.notes ? <OrderFact icon={Store} label="Your notes" value={order.notes} /> : null}
          </CardContent>
        </Card>
      </div>

      <aside className={cn("space-y-4 xl:sticky xl:top-4 xl:self-start", payFirst && "order-first xl:order-none")}>
        <PaymentCard orderId={order.id} audience="buyer" pickup={pickup} onChanged={reload} key={`pay-${order.updated_at ?? ""}`} />

        {!journey.closed && order.tracking_status !== "DELIVERED" ? (
          <Card>
            <CardContent className="grid gap-2 p-5">
              {collectable ? (
                <Button onClick={collected} disabled={busy !== null}>
                  <Check className="h-4 w-4" /> {busy === "collect" ? "Saving…" : "I collected it"}
                </Button>
              ) : null}
              {!pickup && canMarkDelivered(order) ? (
                <Button onClick={() => void received()} disabled={busy !== null}>
                  <Check className="h-4 w-4" /> {busy === "collect" ? "Saving…" : "I have received it"}
                </Button>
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
