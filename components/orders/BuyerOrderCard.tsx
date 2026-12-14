"use client";

import Link from "next/link";
import { CalendarDays, CreditCard, Package, Store, Truck } from "lucide-react";
import { ProductCover } from "@/components/products/productUi";
import { StatusPill, trackingStatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { PAYMENT_TYPE_LABELS, TIME_SLOT_LABELS, money, quantityLabel } from "@/lib/mdtmsLabels";
import { orderJourney } from "@/lib/orderJourney";
import { cn } from "@/lib/utils";
import type { Order, OrderPaymentStatus } from "@/types";
import type { PaymentType, ProductCategory, ProductUnit, TimeSlot } from "@/types/mdtms";

const PAYMENT_STATUS: Record<OrderPaymentStatus, { tone: StatusTone; label: string }> = {
  unpaid: { tone: "waiting", label: "Unpaid" },
  paid: { tone: "success", label: "Paid" },
  refunded: { tone: "neutral", label: "Refunded" },
};

export function paymentStatusPill(status: OrderPaymentStatus | undefined) {
  const s = PAYMENT_STATUS[status ?? "unpaid"];
  return (
    <StatusPill tone={s.tone} dot>
      {s.label}
    </StatusPill>
  );
}

export function paymentTypeLabel(order: Pick<Order, "payment_method" | "card_payment">): string {
  if (order.card_payment) return "Card";
  const method = order.payment_method;
  return PAYMENT_TYPE_LABELS[method as PaymentType] ?? (method ? method.toUpperCase() : "Not set");
}

/** The delivery slot's name, e.g. "Evening"; lowercase it inside a sentence. */
export function slotText(slot: string | null | undefined): string {
  if (!slot) return TIME_SLOT_LABELS.anytime;
  return TIME_SLOT_LABELS[slot as TimeSlot] ?? slot;
}

export function shortDate(text: string | null | undefined): string {
  if (!text) return "—";
  return new Date(`${text.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** One order in the buyer's lists: photo, item, seller, day, progress and payment. */
export function BuyerOrderCard({ order, href }: { order: Order; href: string }) {
  const journey = orderJourney(order);
  const pill = trackingStatusPill(order.tracking_status);
  const product = order.product;
  const title = product ? `${product.name}` : order.package_description || `Shipment #${order.id}`;
  return (
    <Link
      href={href}
      className="group block rounded-2xl border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-card-lg"
    >
      <div className="flex gap-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">
          {product ? (
            <ProductCover
              url={product.image_url}
              category={(product.category ?? "miscellaneous") as ProductCategory}
              alt=""
              className="[&_svg]:h-7 [&_svg]:w-7"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <Package className="h-7 w-7" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold group-hover:underline">{title}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Store className="h-3.5 w-3.5" /> {order.source_name || order.sender_name} · #{order.id}
              </p>
            </div>
            <StatusPill tone={pill.tone} dot>
              {pill.label}
            </StatusPill>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {product ? (
              <span className="font-medium text-foreground">
                {quantityLabel(product.quantity, product.unit as ProductUnit)} · {money(product.goods_total)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {shortDate(order.delivery_date ?? order.created_at)} · {slotText(order.delivery_slot)}
            </span>
            <span className="inline-flex items-center gap-1">
              {order.shipping_method === "pickup" ? <Store className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
              {order.shipping_method === "pickup" ? "Pick-up" : "Delivery"}
            </span>
            <span>{paymentTypeLabel(order)}</span>
            {order.card_due ? (
              <StatusPill tone="brand">
                <CreditCard className="h-3.5 w-3.5" /> Pay now
              </StatusPill>
            ) : (
              paymentStatusPill(order.payment_status)
            )}
          </div>
          {!journey.closed ? (
            <div className="flex items-center gap-3 pt-1">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", journey.percent === 100 ? "bg-charcoal dark:bg-white/80" : "bg-primary")}
                  style={{ width: `${Math.max(journey.percent, 4)}%` }}
                />
              </div>
              <span className="w-10 text-right text-xs font-medium text-muted-foreground">{journey.percent}%</span>
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
