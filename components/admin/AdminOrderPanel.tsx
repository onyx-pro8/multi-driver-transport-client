"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { AuditList } from "@/components/admin/adminUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { deleteOrderAsAdmin, getOrderAdminLog, restoreOrderAsAdmin, updateOrderAsAdmin } from "@/lib/adminApi";
import { TIME_SLOTS, TIME_SLOT_LABELS } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { formatDate } from "@/lib/utils";
import type { Order } from "@/types";
import type { AdminOrderPatch, AuditEntry } from "@/types/admin";
import type { TimeSlot } from "@/types/mdtms";

const ON_THE_ROAD = ["PICKED_UP", "IN_TRANSIT", "PAYMENT_DELIVERED"];
const EARLY = ["AWAITING_CONNECT", "CONFIRMED", "ROUTES_IN_PROGRESS", "ROUTES_READY"];
const WHOLE_UNITS = ["each", "box", "meal"];

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Shown at the top of a deleted order (admins only see one). */
export function DeletedOrderBanner({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const [busy, setBusy] = useState(false);
  if (!order.deleted_at) return null;

  async function restore() {
    setBusy(true);
    try {
      onChange(await restoreOrderAsAdmin(order.id));
      showToast("Order restored. It stays cancelled.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not restore the order", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
      <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium text-red-700 dark:text-red-300">Deleted on {formatDate(order.deleted_at)}</p>
        <p className="text-muted-foreground">
          {order.delete_reason ? `Reason: ${order.delete_reason}. ` : ""}Only admins can see this order. The seller, buyer and drivers cannot.
        </p>
      </div>
      <Button variant="outline" onClick={restore} disabled={busy}>
        <RotateCcw className="h-4 w-4" /> {busy ? "Restoring…" : "Restore"}
      </Button>
    </div>
  );
}

/** System Admin: change or delete the order, and see what admins changed. */
export function AdminOrderPanel({
  order,
  moneyChanges,
  onChange,
}: {
  order: Order;
  /** Counts decisions about the money, which are in the log too. */
  moneyChanges: number;
  onChange: (o: Order) => void;
}) {
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  const [mode, setMode] = useState<"idle" | "edit" | "delete">("idle");
  const [busy, setBusy] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  const loadLog = useCallback(async () => {
    try {
      setLog(await getOrderAdminLog(order.id));
    } catch {
      setLog([]);
    }
  }, [order.id]);

  useEffect(() => {
    void loadLog();
  }, [loadLog, order.updated_at, moneyChanges]);

  const closed = ["CANCELLED", "REJECTED", "DELIVERED"].includes(order.tracking_status);
  const deleted = Boolean(order.deleted_at);
  const deleteBlocked = deleted
    ? null
    : order.tracking_status === "DELIVERED"
      ? "A delivered order stays in the records, so it cannot be deleted."
      : order.payment_status !== "paid"
        ? null
        : !order.card_payment
          ? "The payment is recorded as paid. Record the refund first."
          : order.tracking_status === "CANCELLED"
            ? "The buyer paid by card and did not get everything back, so this order stays in the records."
            : "The buyer paid by card. Cancel the order first: the money then goes back to the card.";

  async function remove() {
    setBusy(true);
    try {
      onChange(await deleteOrderAsAdmin(order.id, deleteReason.trim()));
      setMode("idle");
      setDeleteReason("");
      showToast("Order deleted. Only admins can see it now.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete the order", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-charcoal/15 dark:border-white/10">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">System Admin</p>
          {!deleted && mode === "idle" ? (
            <div className="flex gap-1">
              {!closed ? (
                <Button size="sm" variant="outline" onClick={() => setMode("edit")}>
                  <Pencil className="h-4 w-4" /> Change
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setMode("delete")} aria-label="Delete order">
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          ) : null}
        </div>

        {mode === "edit" ? (
          <EditOrderForm
            order={order}
            onCancel={() => setMode("idle")}
            onSaved={(next) => {
              onChange(next);
              setMode("idle");
            }}
          />
        ) : null}

        {mode === "delete" ? (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="font-medium">Delete order #{order.id}?</p>
            {deleteBlocked ? (
              <p className="text-sm text-muted-foreground">{deleteBlocked}</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {closed
                    ? "The order is hidden from the seller, buyer and drivers."
                    : "The order is cancelled: the stock goes back to the listing, Pit-Stop bookings are cancelled and everyone involved is told. Then it is hidden from the seller, buyer and drivers."}{" "}
                  You can restore it later.
                </p>
                <Textarea
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  rows={2}
                  placeholder="Why is it deleted? The seller and buyer see this with the cancellation."
                  aria-label="Reason"
                />
              </>
            )}
            <div className="flex gap-2">
              {!deleteBlocked ? (
                <Button variant="destructive" onClick={remove} disabled={busy || deleteReason.trim().length < 3}>
                  {busy ? "Deleting…" : "Delete order"}
                </Button>
              ) : null}
              <Button variant="ghost" onClick={() => setMode("idle")} disabled={busy}>
                {deleteBlocked ? "Close" : "Keep order"}
              </Button>
            </div>
          </div>
        ) : null}

        {closed && !deleted && mode === "idle" ? (
          <p className="text-xs text-muted-foreground">This order is closed, so it can no longer change.</p>
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin changes</p>
          <AuditList entries={log} empty="No admin changes to this order." />
        </div>
      </CardContent>
    </Card>
  );
}

function EditOrderForm({ order, onCancel, onSaved }: { order: Order; onCancel: () => void; onSaved: (o: Order) => void }) {
  const product = order.product;
  const pickup = order.shipping_method === "pickup";
  const [date, setDate] = useState(order.delivery_date ?? "");
  const [slot, setSlot] = useState<TimeSlot>((order.delivery_slot as TimeSlot) ?? "anytime");
  const [qty, setQty] = useState(product ? String(product.quantity) : "");
  const [phone, setPhone] = useState(order.receiver_phone ?? "");
  const [notes, setNotes] = useState(order.notes ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const dayLocked = !pickup && ON_THE_ROAD.includes(order.tracking_status);
  const selectionActive = ["pending", "partially_confirmed", "confirmed"].includes(order.route_selection_status ?? "");
  const qtyBlock = !product
    ? null
    : order.payment_status !== "unpaid"
      ? order.card_payment
        ? "The buyer paid this amount by card, so the quantity is fixed."
        : "The payment is recorded, so the quantity is fixed."
      : pickup
        ? null
        : !EARLY.includes(order.tracking_status)
          ? "The goods are packed for the road, so the quantity is fixed."
          : selectionActive
            ? "Drivers are confirming a route, so the quantity is fixed."
            : null;
  const qtyLocked = !product || qtyBlock !== null;
  const qtyHint = qtyBlock ?? (product && !pickup ? "A new quantity clears any routes found so far, and the seller searches again." : null);

  async function save() {
    const patch: AdminOrderPatch = {};
    if (!dayLocked && date && date !== order.delivery_date) patch.delivery_date = date;
    if (!dayLocked && slot !== order.delivery_slot) patch.delivery_slot = slot;
    if (product && !qtyLocked && Number(qty) !== product.quantity) {
      const n = Number(qty);
      if (!(n > 0)) {
        showToast("Enter a quantity above 0", "error");
        return;
      }
      patch.quantity = n;
    }
    if (phone.trim() !== (order.receiver_phone ?? "")) patch.receiver_phone = phone.trim();
    if (notes.trim() !== (order.notes ?? "")) patch.notes = notes.trim();
    if (Object.keys(patch).length === 0) {
      showToast("Nothing changed", "info");
      return;
    }
    if (reason.trim()) patch.reason = reason.trim();
    setBusy(true);
    try {
      onSaved(await updateOrderAsAdmin(order.id, patch));
      showToast("Order changed. The seller and buyer have been told.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not change the order", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="admin-day">{pickup ? "Collect on" : "Delivery day"}</Label>
          <Input id="admin-day" type="date" value={date} min={today()} onChange={(e) => setDate(e.target.value)} disabled={dayLocked} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-slot">Time slot</Label>
          <Select id="admin-slot" value={slot} onChange={(e) => setSlot(e.target.value as TimeSlot)} disabled={dayLocked}>
            {TIME_SLOTS.map((s) => (
              <option key={s} value={s}>
                {TIME_SLOT_LABELS[s]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {dayLocked ? <p className="text-xs text-muted-foreground">The goods are on the road, so the day is fixed.</p> : null}
      {product ? (
        <div className="space-y-1.5">
          <Label htmlFor="admin-qty">Quantity ({product.unit})</Label>
          <Input
            id="admin-qty"
            type="number"
            min={WHOLE_UNITS.includes(product.unit) ? 1 : 0.1}
            step={WHOLE_UNITS.includes(product.unit) ? 1 : 0.1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={qtyLocked}
          />
          {qtyHint ? <p className="text-xs text-muted-foreground">{qtyHint}</p> : null}
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="admin-phone">Buyer phone</Label>
        <Input id="admin-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="admin-notes">Notes for the drivers</Label>
        <Textarea id="admin-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="admin-reason">Why (kept in the log)</Label>
        <Input id="admin-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" maxLength={500} />
      </div>
      <div className="flex gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
