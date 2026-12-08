"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  DollarSign,
  MapPin,
  PackageCheck,
  RefreshCw,
  SlidersHorizontal,
  Truck,
  Warehouse,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Countdown, DraftCode, Fact, SegmentLine, ago, clock, useNow, when } from "@/components/inbox/inboxUi";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { shortDate, slotText } from "@/components/orders/BuyerOrderCard";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { applyManualSegmentCost, confirmSegment, rejectSegment } from "@/lib/api";
import { answerExtension, declinePrice, getDriverInbox, markInboxMessageRead } from "@/lib/inboxApi";
import { money, quantityLabel } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { DriverInbox, InboxCostRequest, InboxExtensionRequest, InboxMessage } from "@/types/inbox";
import type { ProductUnit, Temperature } from "@/types/mdtms";

type Tab = "cost" | "extension" | "shipment" | "transfer";

const TABS: { key: Tab; label: string; code: string; hint: string; icon: LucideIcon; empty: string }[] = [
  {
    key: "cost",
    label: "Cost requests",
    code: "SEGMENT-COST-REQUEST",
    hint: "Price or confirm",
    icon: DollarSign,
    empty: "When a seller needs your price, or picks a route with your zone, it shows up here.",
  },
  {
    key: "extension",
    label: "Extensions",
    code: "SEGMENT-EXTENSION-REQUEST",
    hint: "Cover a gap",
    icon: ArrowLeftRight,
    empty: "When no route reaches a buyer and your zone is next to the gap, you are asked to cover it here.",
  },
  {
    key: "shipment",
    label: "Shipments",
    code: "SHIPMENT-NOTIFICATION",
    hint: "Routes you won",
    icon: PackageCheck,
    empty: "Routes you win appear here with your pickup and hand-over times.",
  },
  {
    key: "transfer",
    label: "Transfers",
    code: "TRANSFER-NOTIFICATION",
    hint: "Hand-off reminders",
    icon: Truck,
    empty: "Reminders before each hand-off, and packages waiting for you at a Pit-Stop.",
  },
];

function isTab(value: string | null): value is Tab {
  return value === "cost" || value === "extension" || value === "shipment" || value === "transfer";
}

export default function InboxPage() {
  return (
    <RoleGuard allow={["driver"]}>
      <DashboardShell title="Response" subtitle="Requests waiting for your answer">
        <Suspense fallback={null}>
          <Inbox />
        </Suspense>
      </DashboardShell>
    </RoleGuard>
  );
}

function Inbox() {
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("tab");
  const [tab, setTabState] = useState<Tab>(isTab(requested) ? requested : "cost");
  const [data, setData] = useState<DriverInbox | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const now = useNow(15_000);

  useEffect(() => {
    if (isTab(requested)) setTabState(requested);
  }, [requested]);

  const load = useCallback(async () => {
    try {
      setData(await getDriverInbox());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your inbox");
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const setTab = (next: Tab) => {
    setTabState(next);
    router.replace(`/inbox?tab=${next}`, { scroll: false });
  };

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const counts: Record<Tab, number> = {
    cost: data?.counts.cost_requests ?? 0,
    extension: data?.counts.extension_requests ?? 0,
    shipment: data?.counts.shipments ?? 0,
    transfer: data?.counts.transfers ?? 0,
  };
  const active = TABS.find((t) => t.key === tab)!;

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="tablist" aria-label="Response inbox">
        {TABS.map((t) => {
          const Icon = t.icon;
          const selected = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              title={t.code}
              onClick={() => setTab(t.key)}
              className={cn(
                "group flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors",
                selected
                  ? "border-primary bg-primary/8 shadow-sm"
                  : "border-border bg-card hover:border-primary/40 hover:bg-muted/60",
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  selected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{t.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{t.hint}</span>
              </span>
              {counts[t.key] > 0 ? (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  {counts[t.key]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {tab === "cost" && data
            ? `Answer within ${data.response_timeout_minutes} minutes, or the seller's route goes to other drivers.`
            : active.empty}
        </p>
        <Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} /> Refresh
        </Button>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!data && !error ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : null}

      {data ? (
        <div className="space-y-3" role="tabpanel">
          {tab === "cost" &&
            (data.cost_requests.length === 0 ? (
              <Empty tab={active} />
            ) : (
              data.cost_requests.map((item) => (
                <CostRequestCard key={`${item.kind}-${item.segment_id}`} item={item} now={now} onDone={load} />
              ))
            ))}
          {tab === "extension" &&
            (data.extension_requests.length === 0 ? (
              <Empty tab={active} />
            ) : (
              data.extension_requests.map((item) => <ExtensionCard key={item.id} item={item} now={now} onDone={load} />)
            ))}
          {tab === "shipment" &&
            (data.shipments.length === 0 ? (
              <Empty tab={active} />
            ) : (
              data.shipments.map((item) => <MessageCard key={item.id} item={item} now={now} onDone={load} />)
            ))}
          {tab === "transfer" &&
            (data.transfers.length === 0 ? (
              <Empty tab={active} />
            ) : (
              data.transfers.map((item) => <MessageCard key={item.id} item={item} now={now} onDone={load} />)
            ))}
        </div>
      ) : null}
    </div>
  );
}

function Empty({ tab }: { tab: (typeof TABS)[number] }) {
  const Icon = tab.icon;
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-6 w-6" />
        </div>
        <p className="font-semibold">Nothing here right now</p>
        <p className="max-w-sm text-sm text-muted-foreground">{tab.empty}</p>
      </CardContent>
    </Card>
  );
}

/** Product, amount, temperature and delivery day of the order a request is about. */
function OrderLine({
  orderId,
  product,
  quantity,
  unit,
  temperature,
  date,
  slot,
}: {
  orderId: number;
  product: string | null;
  quantity: number | null;
  unit: string | null;
  temperature: string | null;
  date: string | null;
  slot: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-semibold">{product ?? `Order #${orderId}`}</span>
      {quantity != null && unit ? (
        <span className="text-muted-foreground">{quantityLabel(quantity, unit as ProductUnit)}</span>
      ) : null}
      {temperature ? <TemperatureBadge temperature={temperature as Temperature} /> : null}
      {date ? (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" />
          {shortDate(date)} · {slotText(slot)}
        </span>
      ) : null}
      <span className="text-xs text-muted-foreground">Order #{orderId}</span>
    </div>
  );
}

type CostMode = "decline" | "reject" | null;

function CostRequestCard({ item, now, onDone }: { item: InboxCostRequest; now: number; onDone: () => Promise<void> }) {
  const [price, setPrice] = useState(item.minimum_fee != null ? item.minimum_fee.toFixed(2) : "");
  const [mode, setMode] = useState<CostMode>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = item.changes.filter((c) => c.status === "pending");
  const declined = item.changes.filter((c) => c.status === "declined");
  const expired = item.expires_at != null && new Date(item.expires_at).getTime() <= now;

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      showToast(done, "success");
      setMode(null);
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  }

  const sendPrice = () => {
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0) {
      showToast("Enter your price for this segment", "error");
      return;
    }
    if (item.minimum_fee != null && value < item.minimum_fee) {
      showToast(`Your minimum fee for this zone is ${money(item.minimum_fee)}`, "error");
      return;
    }
    void act(() => applyManualSegmentCost(item.segment_id, value), "Price sent. The seller can now choose the route.");
  };

  const pill =
    item.kind === "price" ? (
      <StatusPill tone="waiting" dot>
        Price needed
      </StatusPill>
    ) : item.status === "waiting_seller" ? (
      <StatusPill tone="neutral" dot>
        Waiting for the seller
      </StatusPill>
    ) : (
      <StatusPill tone="transit" dot>
        Confirm route
      </StatusPill>
    );

  return (
    <Card className={cn(expired && "opacity-70")}>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <DraftCode code="SEGMENT-COST-REQUEST" number={item.number} />
            <OrderLine
              orderId={item.order_id}
              product={item.product_name}
              quantity={item.quantity}
              unit={item.unit}
              temperature={item.temperature}
              date={item.delivery_date}
              slot={item.delivery_slot}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pill}
            {item.kind === "confirm" ? <Countdown expiresAt={item.expires_at} now={now} /> : null}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentLine from={item.from_label} to={item.to_label} />
            <span className="text-xs text-muted-foreground">Segment {item.segment_index + 1}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Distance" value={item.distance_km != null ? `${item.distance_km.toFixed(1)} km` : "—"} />
            <Fact label="Weight" value={item.package_weight_lbs != null ? `${item.package_weight_lbs} lbs` : "—"} />
            <Fact label="Size" value={item.package_dimensions_in ?? "—"} />
            <Fact label="Asked" value={ago(item.sent_at, now)} />
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">
              {item.kind === "price" ? (item.proposed_fee != null ? "System price" : "Price") : "Proposed fee"}
            </p>
            <p className="text-2xl font-bold tracking-tight">
              {item.proposed_fee != null ? money(item.proposed_fee) : item.kind === "price" ? "Not set yet" : "—"}
            </p>
            {item.kind === "price" && item.proposed_fee == null ? (
              <p className="text-xs text-muted-foreground">Your zone is priced job by job.</p>
            ) : null}
            {item.minimum_fee != null ? (
              <p className="text-xs text-muted-foreground">Your minimum for this zone: {money(item.minimum_fee)}</p>
            ) : null}
          </div>

          {item.kind === "price" && mode === null ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="space-y-1">
                <span className="block text-xs font-medium text-muted-foreground">Your price ($)</span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min={item.minimum_fee ?? 0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-32"
                  aria-label={`Your price for request ${item.number}`}
                />
              </label>
              <Button onClick={sendPrice} disabled={busy}>
                <Check className="h-4 w-4" /> {busy ? "Sending…" : "Send price"}
              </Button>
              <Button variant="outline" onClick={() => setMode("decline")} disabled={busy}>
                Decline
              </Button>
            </div>
          ) : null}

          {item.kind === "confirm" && mode === null ? (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  void act(
                    () => confirmSegment(item.segment_id),
                    pending.length ? "Accepted on the current terms. Your open asks were withdrawn." : "Segment accepted.",
                  )
                }
                disabled={busy || expired}
              >
                <Check className="h-4 w-4" /> Accept
              </Button>
              <Link
                href={`/inbox/segments/${item.segment_id}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:bg-muted"
              >
                <SlidersHorizontal className="h-4 w-4" /> View / modify
              </Link>
              <Button variant="outline" onClick={() => setMode("reject")} disabled={busy || expired}>
                <XCircle className="h-4 w-4" /> Reject
              </Button>
            </div>
          ) : null}
        </div>

        {mode ? (
          <div className="space-y-2 rounded-xl border border-border p-3">
            <p className="text-sm font-medium">
              {mode === "decline" ? "Decline to price this order?" : "Reject this segment?"}
            </p>
            <p className="text-xs text-muted-foreground">
              {mode === "decline"
                ? "The seller is told to choose a route without you."
                : "The seller's next route without you is offered automatically."}
            </p>
            <Textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (optional, the seller sees it)"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => (mode === "decline" ? declinePrice(item.segment_id, reason) : rejectSegment(item.segment_id, reason)),
                    mode === "decline" ? "You declined to price this order." : "Segment rejected. The seller has been told.",
                  )
                }
              >
                {busy ? "Saving…" : mode === "decline" ? "Decline" : "Reject segment"}
              </Button>
              <Button variant="ghost" onClick={() => setMode(null)} disabled={busy}>
                Back
              </Button>
            </div>
          </div>
        ) : null}

        {pending.length > 0 || declined.length > 0 ? (
          <div className="space-y-1.5 border-t border-border pt-3">
            {pending.map((c) => (
              <p key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                <StatusPill tone="waiting">Asked</StatusPill>
                {c.summary}
              </p>
            ))}
            {declined.map((c) => (
              <p key={c.id} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <StatusPill tone="danger">Declined</StatusPill>
                {c.summary}
              </p>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

const EXTENSION_PILLS: Record<InboxExtensionRequest["status"], { tone: "waiting" | "success" | "danger" | "neutral"; label: string }> = {
  pending: { tone: "waiting", label: "Waiting for you" },
  accepted: { tone: "success", label: "You cover it" },
  declined: { tone: "neutral", label: "Declined" },
  expired: { tone: "danger", label: "Expired" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

function ExtensionCard({ item, now, onDone }: { item: InboxExtensionRequest; now: number; onDone: () => Promise<void> }) {
  const [fee, setFee] = useState("");
  const [minutes, setMinutes] = useState("");
  const [busy, setBusy] = useState(false);
  const pill = EXTENSION_PILLS[item.status];
  const open = item.status === "pending" && new Date(item.expires_at).getTime() > now;

  async function answer(accept: boolean) {
    const extraFee = Number(fee);
    const extraMinutes = minutes ? Number(minutes) : 0;
    if (accept && (!fee || !Number.isFinite(extraFee) || extraFee < 0)) {
      showToast("Enter the extra fee for covering the gap", "error");
      return;
    }
    if (accept && (!Number.isInteger(extraMinutes) || extraMinutes < 0)) {
      showToast("Enter the extra time in whole minutes", "error");
      return;
    }
    setBusy(true);
    try {
      await answerExtension(item.id, accept ? { accept, extra_fee: extraFee, extra_minutes: extraMinutes } : { accept });
      showToast(accept ? "Thanks. The seller can now choose a route through your zone." : "Declined.", "success");
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <DraftCode code="SEGMENT-EXTENSION-REQUEST" number={item.number} />
            <OrderLine
              orderId={item.order_id}
              product={item.product_name}
              quantity={null}
              unit={null}
              temperature={null}
              date={item.delivery_date}
              slot={item.delivery_slot}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={pill.tone} dot>
              {pill.label}
            </StatusPill>
            {item.status === "pending" ? <Countdown expiresAt={item.expires_at} now={now} /> : null}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <p className="text-sm">
            No route reaches this buyer. The gap is {item.side === "before" ? "after" : "before"} your zone.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <SegmentLine from={`Your zone ${item.zone_name}`} to={`${item.target_driver_name}'s zone ${item.target_zone_name}`} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Fact label="Gap" value={item.gap_km != null ? `${item.gap_km.toFixed(1)} km` : "—"} />
            <Fact
              label="Hand-over point"
              value={
                item.handoff_lat != null && item.handoff_lng != null ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {item.handoff_lat.toFixed(4)}, {item.handoff_lng.toFixed(4)}
                  </span>
                ) : (
                  "—"
                )
              }
            />
            <Fact label="Asked" value={ago(item.created_at, now)} />
          </div>
        </div>

        {item.status === "accepted" ? (
          <p className="text-sm text-muted-foreground">
            You asked for {money(item.extra_fee)} extra and {item.extra_minutes ?? 0} more minutes.
          </p>
        ) : null}

        {open ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-muted-foreground">Extra fee ($)</span>
              <Input type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className="w-32" />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-medium text-muted-foreground">Extra time (min)</span>
              <Input type="number" min={0} step="5" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="w-32" />
            </label>
            <Button onClick={() => void answer(true)} disabled={busy}>
              <Check className="h-4 w-4" /> Accept
            </Button>
            <Button variant="outline" onClick={() => void answer(false)} disabled={busy}>
              Decline
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function MessageCard({ item, now, onDone }: { item: InboxMessage; now: number; onDone: () => Promise<void> }) {
  const unread = !item.read_at;
  const pitstop = item.data.pitstop ?? (item.data.pitstop_name ? { name: item.data.pitstop_name, address: item.data.pitstop_address ?? "" } : null);

  const read = async () => {
    if (!unread) return;
    try {
      await markInboxMessageRead(item.id);
      await onDone();
    } catch {
      // Reading is best-effort; the badge clears on the next refresh.
    }
  };

  return (
    <Card className={cn(unread && "border-primary/40")}>
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <DraftCode code={item.kind === "shipment" ? "SHIPMENT-NOTIFICATION" : "TRANSFER-NOTIFICATION"} number={item.number} unread={unread} />
            <p className="font-semibold">{item.title}</p>
          </div>
          <span className="text-xs text-muted-foreground">{ago(item.created_at, now)}</span>
        </div>
        <p className="text-sm text-muted-foreground">{item.body}</p>
        <div className="flex flex-wrap gap-2">
          {item.data.pickup_at ? <TimeChip label="Pick up" iso={item.data.pickup_at} /> : null}
          {item.data.handover_at ? <TimeChip label={item.kind === "transfer" ? "Hand-off" : "Hand over"} iso={item.data.handover_at} /> : null}
          {item.data.fee != null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              <DollarSign className="h-3 w-3" /> {money(item.data.fee)}
            </span>
          ) : null}
          {pitstop ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
              <Warehouse className="h-3 w-3 text-primary" /> {pitstop.name}
            </span>
          ) : null}
        </div>
        {item.data.release_code ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-charcoal px-4 py-3 text-white dark:bg-white/90 dark:text-charcoal">
            <div>
              <p className="text-[11px] uppercase tracking-wide opacity-70">Release code{item.data.package_number ? ` · ${item.data.package_number}` : ""}</p>
              <p className="font-mono text-2xl font-semibold tracking-[0.3em]">{item.data.release_code}</p>
            </div>
            <p className="max-w-[16rem] text-xs opacity-80">Give it to the Pit-Stop when you collect. Do not share it with anyone else.</p>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-1">
          {item.order_id != null ? (
            <Link
              href={`/confirmations/order/${item.order_id}/tracking`}
              onClick={() => void read()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Truck className="h-3.5 w-3.5" /> Open shipment
            </Link>
          ) : null}
          {item.data.segment_id ? (
            <Link
              href={`/inbox/segments/${item.data.segment_id}`}
              onClick={() => void read()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              Segment details
            </Link>
          ) : null}
          {unread ? (
            <Button size="sm" variant="ghost" onClick={() => void read()}>
              Mark as read
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function TimeChip({ label, iso }: { label: string; iso: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium" title={when(iso)}>
        {clock(iso)}
      </span>
    </span>
  );
}
