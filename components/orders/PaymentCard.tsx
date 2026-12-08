"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, CreditCard, History, RotateCcw, Undo2 } from "lucide-react";
import { OrderRow } from "@/components/orders/OrderJourneySteps";
import { paymentStatusPill } from "@/components/orders/BuyerOrderCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { changePaymentType, getOrderPayment, recordPaymentStatus } from "@/lib/paymentApi";
import { money } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { PaymentType } from "@/types/mdtms";
import type { OrderPayment, PaymentEvent, PaymentStatus } from "@/types/payment";

const STATUS_WORD: Record<PaymentStatus, string> = { unpaid: "unpaid", paid: "paid", refunded: "refunded" };

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * Draft: Review Payment. The buyer sees how they pay and may switch type until
 * the route is confirmed; the seller (or System Admin) records paid and refunds.
 * MDTMS never moves the money itself.
 */
export function PaymentCard({
  orderId,
  audience,
  onChanged,
}: {
  orderId: number;
  audience: "buyer" | "seller";
  onChanged?: () => void;
}) {
  const [payment, setPayment] = useState<OrderPayment | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    getOrderPayment(orderId)
      .then((p) => {
        setPayment(p);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the payment"));
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = (p: OrderPayment) => {
    setPayment(p);
    onChanged?.();
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" />
          <p className="font-semibold">{audience === "buyer" ? "Review payment" : "Payment"}</p>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {!payment && !error ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : null}
        {payment ? <PaymentBody payment={payment} audience={audience} onChanged={changed} /> : null}
      </CardContent>
    </Card>
  );
}

function PaymentBody({
  payment: p,
  audience,
  onChanged,
}: {
  payment: OrderPayment;
  audience: "buyer" | "seller";
  onChanged: (p: OrderPayment) => void;
}) {
  const [editingType, setEditingType] = useState(false);
  const [type, setType] = useState<PaymentType>(p.payment_type as PaymentType);
  const [action, setAction] = useState<PaymentStatus | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);

  const saveType = async () => {
    setBusy(true);
    try {
      const next = await changePaymentType(p.order_id, type);
      showToast(`You now pay by ${next.payment_type_label}`, "success");
      setEditingType(false);
      onChanged(next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not change the payment type", "error");
    } finally {
      setBusy(false);
    }
  };

  const record = async (status: PaymentStatus) => {
    setBusy(true);
    try {
      const next = await recordPaymentStatus(p.order_id, status, note);
      showToast(`Payment recorded as ${STATUS_WORD[status]}`, "success");
      setAction(null);
      setNote("");
      onChanged(next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not record the payment", "error");
    } finally {
      setBusy(false);
    }
  };

  const total = (p.goods_total ?? 0) + p.storage_fee;

  return (
    <>
      <div className="space-y-2 text-sm">
        <OrderRow
          label="Payment type"
          value={
            <span className="inline-flex items-center gap-2">
              {p.payment_type_label}
              {audience === "buyer" && p.can_change_type && !editingType ? (
                <button type="button" onClick={() => setEditingType(true)} className="text-xs font-medium text-primary hover:underline">
                  Change
                </button>
              ) : null}
            </span>
          }
        />
        <OrderRow label="Status" value={paymentStatusPill(p.payment_status)} />
        {p.goods_total != null ? <OrderRow label="Goods" value={money(p.goods_total)} /> : null}
        {p.storage_fee > 0 ? <OrderRow label="Pit-Stop storage" value={money(p.storage_fee)} /> : null}
        {p.storage_fee > 0 && p.goods_total != null ? <OrderRow label="Total" value={<span className="font-semibold">{money(total)}</span>} /> : null}
        {p.paid_at && p.payment_status !== "unpaid" ? <OrderRow label="Paid" value={when(p.paid_at)} /> : null}
        {p.refunded_at ? <OrderRow label="Refunded" value={when(p.refunded_at)} /> : null}
      </div>
      {p.payment_note ? <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">“{p.payment_note}”</p> : null}

      {editingType ? (
        <div className="space-y-2 rounded-xl border border-border p-3">
          <Select value={type} onChange={(e) => setType(e.target.value as PaymentType)} aria-label="Payment type">
            {p.type_options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          {type === "pff" && p.payment_type !== "pff" ? (
            <p className="text-xs text-muted-foreground">Pay to Forwarder sends your payment ahead on its own route. The seller finds routes again.</p>
          ) : null}
          {type === "online" ? <p className="text-xs text-muted-foreground">Pay the seller online yourself; MDTMS only records it.</p> : null}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void saveType()} disabled={busy || type === p.payment_type}>
              {busy ? "Saving…" : "Save"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditingType(false);
                setType(p.payment_type as PaymentType);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {audience === "buyer" && !p.can_change_type && p.change_blocked_reason && p.payment_status === "unpaid" ? (
        <p className="text-xs text-muted-foreground">The payment type is set: {p.change_blocked_reason.toLowerCase()}</p>
      ) : null}
      {p.payment_type === "online" && audience === "seller" && p.payment_status === "unpaid" ? (
        <p className="text-xs text-muted-foreground">Online payments happen outside MDTMS. Mark it paid once the money reaches you.</p>
      ) : null}

      {p.status_options.length > 0 ? (
        action ? (
          <div className="space-y-2 rounded-xl border border-border p-3">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={action === "refunded" ? "Why is it refunded? (optional)" : "Note, e.g. a receipt number (optional)"}
              maxLength={500}
              aria-label="Note"
            />
            <div className="flex gap-2">
              <Button size="sm" variant={action === "refunded" ? "danger" : "primary"} onClick={() => void record(action)} disabled={busy}>
                {busy ? "Saving…" : action === "paid" ? "Mark paid" : action === "refunded" ? "Record refund" : "Mark unpaid"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAction(null)} disabled={busy}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {p.status_options.includes("paid") ? (
              <Button size="sm" onClick={() => setAction("paid")}>
                <Check className="h-4 w-4" /> Mark paid
              </Button>
            ) : null}
            {p.status_options.includes("refunded") ? (
              <Button size="sm" variant="outline" onClick={() => setAction("refunded")}>
                <RotateCcw className="h-4 w-4" /> Refund
              </Button>
            ) : null}
            {p.status_options.includes("unpaid") ? (
              <Button size="sm" variant="ghost" onClick={() => setAction("unpaid")}>
                <Undo2 className="h-4 w-4" /> Mark unpaid
              </Button>
            ) : null}
          </div>
        )
      ) : null}

      {p.events.length > 0 ? (
        <div className="border-t border-border pt-3">
          <button
            type="button"
            onClick={() => setHistory((h) => !h)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            aria-expanded={history}
          >
            <History className="h-3.5 w-3.5" /> History ({p.events.length})
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", history && "rotate-180")} />
          </button>
          {history ? (
            <ul className="mt-2 space-y-2">
              {p.events.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

const TYPE_NAMES: Record<string, string> = { pff: "Pay to Forwarder", cod: "Cash on Delivery", cash: "Cash", online: "Online" };

function EventRow({ event: e }: { event: PaymentEvent }) {
  const what =
    e.kind === "type"
      ? `Payment type: ${TYPE_NAMES[e.old_value ?? ""] ?? e.old_value ?? "—"} → ${TYPE_NAMES[e.new_value] ?? e.new_value}`
      : `Marked ${e.new_value}`;
  return (
    <li className="text-xs">
      <p className="font-medium text-foreground">{what}</p>
      <p className="text-muted-foreground">
        {when(e.created_at)}
        {e.actor_name ? ` · ${e.actor_name}` : ""}
        {e.note ? ` · “${e.note}”` : ""}
      </p>
    </li>
  );
}
