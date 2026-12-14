"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Clock, CreditCard, DollarSign, Truck, Warehouse, XCircle, type LucideIcon } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Countdown, DraftCode, Fact, SegmentLine, clock, toLocalInput, useNow, when } from "@/components/inbox/inboxUi";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { DeliveryCodeEntry } from "@/components/payments/DeliveryCode";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { DriverPitstopCard } from "@/components/pitstop/DriverPitstopCard";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { confirmSegment, rejectSegment } from "@/lib/api";
import { askForChange, getDriverSegment } from "@/lib/inboxApi";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { ChangeKind, ChangeStatus, DriverSegmentView } from "@/types/inbox";
import type { ProductUnit, Temperature } from "@/types/mdtms";

/** Driver: one segment of a route the seller chose — accept, ask for changes, or reject. */
export default function DriverSegmentPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [view, setView] = useState<DriverSegmentView | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setView(await getDriverSegment(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the segment");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <RoleGuard allow={["driver"]}>
      <DashboardShell
        title={view ? `Segment ${view.segment_index + 1} of ${view.segment_count}` : "Segment"}
        subtitle={view ? `Order #${view.order_id}${view.order.product_name ? ` · ${view.order.product_name}` : ""}` : "Loading…"}
      >
        <div className="px-4 pb-4 sm:px-6">
          <Link href="/inbox" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Response
          </Link>
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {view ? <SegmentDetail view={view} reload={load} /> : null}
        {!view && !error ? <div className="mx-6 h-96 animate-pulse rounded-2xl bg-muted" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}

const STATUS: Record<string, { tone: StatusTone; label: string }> = {
  pending: { tone: "transit", label: "Waiting for your answer" },
  accepted: { tone: "success", label: "You confirmed" },
  rejected: { tone: "danger", label: "Rejected" },
};

const CHANGE_TONE: Record<ChangeStatus, StatusTone> = {
  pending: "waiting",
  approved: "success",
  declined: "danger",
  withdrawn: "neutral",
};

const CHANGE_LABEL: Record<ChangeStatus, string> = {
  pending: "Waiting for the seller",
  approved: "Approved",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

function SegmentDetail({ view, reload }: { view: DriverSegmentView; reload: () => Promise<void> }) {
  const router = useRouter();
  const now = useNow(15_000);
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const status = view.confirmation_status && view.is_current_selection ? STATUS[view.confirmation_status] : null;
  const pending = view.changes.filter((c) => c.status === "pending");
  const expired = view.expires_at != null && new Date(view.expires_at).getTime() <= now;
  const confirmed = view.is_current_selection && view.confirmation_status === "accepted";

  async function act(kind: "accept" | "reject", action: () => Promise<unknown>, done: string) {
    setBusy(kind);
    try {
      await action();
      showToast(done, "success");
      if (kind === "reject") router.push("/inbox");
      else await reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        {view.card?.enter_code ? (
          <Card className="border-primary/40">
            <CardContent className="p-5">
              <DeliveryCodeEntry orderId={view.order_id} onDelivered={() => void reload()} />
            </CardContent>
          </Card>
        ) : null}
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <DraftCode code="SEGMENT-COST-REQUEST" number={view.number} />
              <div className="flex flex-wrap items-center gap-2">
                {status ? (
                  <StatusPill tone={status.tone} dot>
                    {status.label}
                  </StatusPill>
                ) : (
                  <StatusPill tone="neutral">Not the chosen route</StatusPill>
                )}
                {view.can_change ? <Countdown expiresAt={view.expires_at} now={now} /> : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="text-lg font-semibold">{view.order.product_name ?? `Order #${view.order_id}`}</span>
              {view.order.quantity != null && view.order.unit ? (
                <span className="text-muted-foreground">{quantityLabel(view.order.quantity, view.order.unit as ProductUnit)}</span>
              ) : null}
              {view.order.temperature ? <TemperatureBadge temperature={view.order.temperature as Temperature} /> : null}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Delivery" value={`${shortDate(view.order.delivery_date)} · ${slotText(view.order.delivery_slot)}`} />
              <Fact label="Distance" value={view.distance_km != null ? `${view.distance_km.toFixed(1)} km` : "—"} />
              <Fact label="Weight" value={view.order.package_weight_lbs != null ? `${view.order.package_weight_lbs} lbs` : "—"} />
              <Fact label="Size" value={view.order.package_dimensions_in ?? "—"} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>The route</CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <ol className="relative space-y-4 border-l border-border pl-6">
              {view.legs.map((leg) => (
                <li key={leg.segment_index} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2",
                      leg.is_mine ? "border-primary bg-primary" : "border-border bg-card",
                    )}
                  />
                  <div
                    className={cn(
                      "rounded-xl border p-3",
                      leg.is_mine ? "border-primary/40 bg-primary/5" : "border-border",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        Segment {leg.segment_index + 1} · {leg.driver_name}
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {clock(leg.pickup_at)} → {clock(leg.handover_at)}
                      </span>
                    </div>
                    <SegmentLine from={leg.from_label} to={leg.to_label} className="mt-1 text-muted-foreground" />
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {view.changes.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Your asks</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-5 pt-0">
              {view.changes.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{c.summary}</p>
                    {c.note ? <p className="text-xs text-muted-foreground">“{c.note}”</p> : null}
                  </div>
                  <StatusPill tone={CHANGE_TONE[c.status]}>{CHANGE_LABEL[c.status]}</StatusPill>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        <Card>
          <CardContent className="space-y-4 p-5">
            <p className="font-semibold">Your terms</p>
            <Term
              icon={DollarSign}
              label="Fee"
              value={money(view.fee)}
              hint={view.minimum_fee != null ? `Your minimum: ${money(view.minimum_fee)}` : undefined}
            />
            <Term icon={Clock} label="Pick up" value={when(view.pickup_at)} hint={`Hand over ${when(view.handover_at)}`} />
            {view.segment_index < view.segment_count - 1 ? (
              <Term
                icon={Warehouse}
                label="Pit-Stop if the next driver is late"
                value={view.pitstop ? view.pitstop.name : "Hand over at the transfer point"}
                hint={view.pitstop?.address || undefined}
              />
            ) : (
              <Term icon={Warehouse} label="Last stop" value="Deliver to the buyer" />
            )}
          </CardContent>
        </Card>

        <DriverPitstopCard view={view} onChanged={reload} />

        {confirmed && view.card?.waiting ? (
          <Card>
            <CardContent className="flex items-start gap-3 p-5 text-sm text-muted-foreground">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {view.card.waiting}
            </CardContent>
          </Card>
        ) : null}

        {view.can_change ? (
          <>
            <ChangeForm view={view} onSent={reload} />
            <Card>
              <CardContent className="space-y-3 p-5">
                <p className="font-semibold">Your answer</p>
                {pending.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    The seller is looking at {pending.length === 1 ? "your ask" : `${pending.length} asks`}. Accepting now keeps the current terms.
                  </p>
                ) : null}
                {rejecting ? (
                  <div className="space-y-2">
                    <Textarea
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Reason (optional, the seller sees it)"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        disabled={busy !== null}
                        onClick={() =>
                          void act("reject", () => rejectSegment(view.segment_id, reason), "Segment rejected. The seller has been told.")
                        }
                      >
                        {busy === "reject" ? "Rejecting…" : "Reject segment"}
                      </Button>
                      <Button variant="ghost" onClick={() => setRejecting(false)} disabled={busy !== null}>
                        Back
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Button
                      disabled={busy !== null || expired}
                      onClick={() => void act("accept", () => confirmSegment(view.segment_id), "Segment accepted.")}
                    >
                      <Check className="h-4 w-4" /> {busy === "accept" ? "Accepting…" : "Accept on these terms"}
                    </Button>
                    <Button variant="outline" disabled={busy !== null || expired} onClick={() => setRejecting(true)}>
                      <XCircle className="h-4 w-4" /> Reject
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="flex items-start gap-3 p-5 text-sm text-muted-foreground">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              {view.confirmation_status === "accepted"
                ? "You confirmed this segment. Your times are in Shipments once every driver confirms."
                : "This request is closed, so nothing can be changed here."}
            </CardContent>
          </Card>
        )}
      </aside>
    </div>
  );
}

function Term({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

const KIND_LABEL: Record<ChangeKind, string> = {
  fee: "A different fee",
  pickup_time: "A different pickup time",
  pitstop: "A different Pit-Stop",
};

/** Ask the seller for a different fee, pickup time or Pit-Stop. */
function ChangeForm({ view, onSent }: { view: DriverSegmentView; onSent: () => Promise<void> }) {
  const [kind, setKind] = useState<ChangeKind>("fee");
  const [fee, setFee] = useState(view.fee != null ? view.fee.toFixed(2) : "");
  const [time, setTime] = useState(toLocalInput(view.pickup_at));
  const [pitstop, setPitstop] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const options = view.pitstop_options.filter((p) => p.id !== view.pitstop?.id);

  const send = async () => {
    let value: number | string;
    if (kind === "fee") {
      value = Number(fee);
      if (!Number.isFinite(value) || value <= 0) return showToast("Enter the fee you want", "error");
      if (view.minimum_fee != null && value < view.minimum_fee) {
        return showToast(`Your minimum fee for this zone is ${money(view.minimum_fee)}`, "error");
      }
    } else if (kind === "pickup_time") {
      if (!time) return showToast("Pick a time", "error");
      value = new Date(time).toISOString();
    } else {
      if (!pitstop) return showToast("Choose a Pit-Stop", "error");
      value = Number(pitstop);
    }
    setBusy(true);
    try {
      await askForChange(view.segment_id, { kind, value, note: note.trim() || undefined });
      showToast("Sent to the seller. You will hear back in your notifications.", "success");
      setNote("");
      await onSent();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div>
          <p className="font-semibold">Ask for a change</p>
          <p className="text-xs text-muted-foreground">The seller approves or declines it. Approving your last ask confirms the segment.</p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="tablist">
          {(Object.keys(KIND_LABEL) as ChangeKind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
                kind === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {k === "fee" ? "Fee" : k === "pickup_time" ? "Pickup time" : "Pit-Stop"}
            </button>
          ))}
        </div>

        {kind === "fee" ? (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">New fee ($)</span>
            <Input type="number" min={view.minimum_fee ?? 0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
          </label>
        ) : null}
        {kind === "pickup_time" ? (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              New pickup time ({clock(view.slot_window.start)} to {clock(view.slot_window.end)})
            </span>
            <Input
              type="datetime-local"
              min={toLocalInput(view.slot_window.start)}
              max={toLocalInput(view.slot_window.end)}
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        ) : null}
        {kind === "pitstop" ? (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Pit-Stop near your zone</span>
            {options.length ? (
              <Select value={pitstop} onChange={(e) => setPitstop(e.target.value)}>
                <option value="">Choose…</option>
                {options.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.distance_km != null ? ` · ${p.distance_km.toFixed(1)} km` : ""}
                  </option>
                ))}
              </Select>
            ) : (
              <p className="text-sm text-muted-foreground">No other approved Pit-Stop near your zone.</p>
            )}
          </label>
        ) : null}
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the seller (optional)" />
        <Button className="w-full" onClick={() => void send()} disabled={busy}>
          {busy ? "Sending…" : `Ask for ${KIND_LABEL[kind].toLowerCase()}`}
        </Button>
      </CardContent>
    </Card>
  );
}
