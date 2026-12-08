"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  KeyRound,
  PackageCheck,
  PackageOpen,
  RefreshCw,
  Thermometer,
  Truck,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { BookingPill, CustodyLog, duration, toneBorder } from "@/components/pitstop/bookingUi";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductThumb } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { clock, useNow, when } from "@/components/inbox/inboxUi";
import {
  checkInPackage,
  getBooking,
  getMyBookings,
  releasePackage,
  reportBookingProblem,
  resolveBookingProblem,
  sendNewCode,
} from "@/lib/pitstopBookingApi";
import { money } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Temperature } from "@/types/mdtms";
import type { CustodyEvent, PitstopBooking, ProblemKind, ProviderBookingSummary } from "@/types/pitstopBooking";

export default function PackagesPage() {
  return (
    <RoleGuard allow={["pitstop"]}>
      <DashboardShell title="Packages" subtitle="Check-ins, release codes and fees">
        <Packages />
      </DashboardShell>
    </RoleGuard>
  );
}

type Scope = "active" | "all";

function Packages() {
  const [scope, setScope] = useState<Scope>("active");
  const [items, setItems] = useState<PitstopBooking[] | null>(null);
  const [summary, setSummary] = useState<ProviderBookingSummary | null>(null);
  const [error, setError] = useState("");
  const now = useNow();

  const load = useCallback(async () => {
    try {
      const data = await getMyBookings(scope);
      setItems(data.items);
      setSummary(data.summary);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load packages");
    }
  }, [scope]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Tile icon={PackageOpen} label="To check in" value={summary?.to_check_in} tone="amber" />
        <Tile icon={PackageCheck} label="Stored" value={summary?.stored} tone="green" />
        <Tile icon={Clock} label="Waiting" value={summary?.waiting} tone="amber" />
        <Tile icon={AlertTriangle} label="Problems" value={summary?.problems} tone="red" />
        <Tile icon={Truck} label="Booked" value={summary?.incoming} tone="neutral" />
        <Tile icon={DollarSign} label="Earned" value={summary ? money(summary.earned) : undefined} tone="charcoal" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <ChoiceChip active={scope === "active"} onClick={() => setScope("active")}>
            Open
          </ChoiceChip>
          <ChoiceChip active={scope === "all"} onClick={() => setScope("all")}>
            All, with history
          </ChoiceChip>
        </div>
        <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <Legend className="bg-brand-500" label="Stored" />
          <Legend className="bg-amber-500" label="Check in or waiting" />
          <Legend className="bg-red-500" label="Problem" />
        </p>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {items === null && !error ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : null}

      {items && items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <PackageCheck className="h-7 w-7" />
            </span>
            <p className="text-lg font-semibold">No packages right now</p>
            <p className="max-w-md text-sm text-muted-foreground">
              When a route through your Pit-Stop is confirmed it shows here as booked. If the next driver is late,
              the driver leaves the package with you and you check it in.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {items && items.length > 0 ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {items.map((b) => (
            <PackageCard key={b.id} booking={b} now={now} onChanged={load} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const TILE_TONE = {
  green: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  red: "bg-red-500/10 text-red-700 dark:text-red-300",
  neutral: "bg-muted text-muted-foreground",
  charcoal: "bg-charcoal text-white dark:bg-white/90 dark:text-charcoal",
} as const;

function Tile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Clock;
  label: string;
  value: number | string | undefined;
  tone: keyof typeof TILE_TONE;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", TILE_TONE[tone])}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xl font-bold leading-tight">{value ?? "–"}</p>
          <p className="truncate text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-2.5 w-2.5 rounded-full", className)} />
      {label}
    </span>
  );
}

function PackageCard({ booking: b, now, onChanged }: { booking: PitstopBooking; now: number; onChanged: () => Promise<void> }) {
  const [panel, setPanel] = useState<"problem" | "log" | null>(null);
  const [events, setEvents] = useState<CustodyEvent[] | null>(null);
  const open = b.status === "reserved" || b.status === "dropped_off" || b.status === "stored";
  const coldChain = b.order.temperature === "chilled" || b.order.temperature === "frozen";

  const showLog = async () => {
    if (panel === "log") return setPanel(null);
    setPanel("log");
    try {
      setEvents((await getBooking(b.id)).events ?? []);
    } catch {
      setEvents([]);
    }
  };

  return (
    <Card className={cn("border-l-4", toneBorder(b.tone))}>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <ProductThumb url={b.order.image_url} category={b.order.category} className="h-14 w-14 rounded-2xl" />
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-lg font-semibold tracking-tight">{b.package_number}</p>
              <p className="text-sm text-muted-foreground">
                Order #{b.order_id}
                {b.order.product_name ? ` · ${b.order.product_name}` : ""}
                {b.order.quantity != null ? ` × ${b.order.quantity} ${b.order.unit ?? ""}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <BookingPill booking={b} provider />
            {b.order.temperature ? <TemperatureBadge temperature={b.order.temperature as Temperature} /> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <span className="font-medium">{b.from_driver.name}</span>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-medium">{b.storage.name}</span>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-medium">{b.to_driver.name}</span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
          <Fact label={b.dropped_at ? "Dropped off" : "Expected"} value={b.dropped_at ? when(b.dropped_at) : when(b.expected_at)} />
          {b.stored_at ? <Fact label={b.released_at ? "Stored for" : "Stored"} value={b.released_at ? duration(b.stored_at, b.released_at) : `${clock(b.stored_at)} · ${duration(b.stored_at, now)}`} /> : null}
          {b.compartment ? <Fact label="Compartment" value={b.compartment} /> : null}
          {b.drop_condition ? <Fact label="Condition" value={(b.check_in_condition ?? b.drop_condition) === "damaged" ? "Damaged" : "Good"} /> : null}
          {b.status === "released" ? (
            <Fact label="Storage fee" value={`${money(b.fee)} (${b.hours_billed} h)`} />
          ) : b.fee_so_far != null ? (
            <Fact label="Fee so far" value={`${money(b.fee_so_far)} · ${money(b.rate_per_hour, "/h")}`} />
          ) : null}
        </dl>

        {b.drop_note ? <p className="text-sm text-muted-foreground">Driver’s note: “{b.drop_note}”</p> : null}
        {b.problem ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> {b.problem}
              {b.problem_note ? <span className="text-red-700/80 dark:text-red-300/80">· {b.problem_note}</span> : null}
            </span>
            {open ? <ResolveButton id={b.id} onDone={onChanged} /> : null}
          </div>
        ) : null}

        {b.status === "dropped_off" ? <CheckInForm booking={b} coldChain={coldChain} onDone={onChanged} /> : null}
        {b.status === "stored" ? <ReleaseForm booking={b} onDone={onChanged} /> : null}
        {b.status === "reserved" ? (
          <p className="text-sm text-muted-foreground">
            Booked in case {b.to_driver.name} is late. You will be told when {b.from_driver.name} leaves the package.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" variant="ghost" onClick={() => void showLog()} aria-expanded={panel === "log"}>
            Custody log <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", panel === "log" && "rotate-180")} />
          </Button>
          {open && !b.problem ? (
            <Button size="sm" variant="ghost" onClick={() => setPanel(panel === "problem" ? null : "problem")}>
              <AlertTriangle className="h-3.5 w-3.5" /> Report a problem
            </Button>
          ) : null}
        </div>
        {panel === "log" ? events === null ? <p className="text-xs text-muted-foreground">Loading…</p> : <CustodyLog events={events} /> : null}
        {panel === "problem" ? (
          <ProblemForm
            id={b.id}
            onDone={async () => {
              setPanel(null);
              await onChanged();
            }}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium">{value}</dd>
    </div>
  );
}

function CheckInForm({ booking, coldChain, onDone }: { booking: PitstopBooking; coldChain: boolean; onDone: () => Promise<void> }) {
  const [number, setNumber] = useState("");
  const [condition, setCondition] = useState<"good" | "damaged">("good");
  const [compartment, setCompartment] = useState("");
  const [tempOk, setTempOk] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await checkInPackage(booking.id, {
        package_number: number,
        condition,
        compartment: compartment.trim() || undefined,
        temperature_ok: coldChain ? tempOk : undefined,
      });
      showToast(`${booking.package_number} checked in. ${booking.to_driver.name} has been sent the release code.`, "success");
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not check in", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
      <p className="text-sm font-semibold">Check in the package</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`pkg-${booking.id}`}>Package number on the label</Label>
          <Input
            id={`pkg-${booking.id}`}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="PKG-00000"
            autoComplete="off"
            className="font-mono uppercase"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`cmp-${booking.id}`}>Compartment (optional)</Label>
          <Input id={`cmp-${booking.id}`} value={compartment} onChange={(e) => setCompartment(e.target.value)} placeholder="e.g. B2" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Condition</span>
        <ChoiceChip active={condition === "good"} onClick={() => setCondition("good")}>
          <CheckCircle2 className="h-3.5 w-3.5" /> Good
        </ChoiceChip>
        <ChoiceChip active={condition === "damaged"} onClick={() => setCondition("damaged")}>
          <AlertTriangle className="h-3.5 w-3.5" /> Damaged
        </ChoiceChip>
      </div>
      {coldChain ? (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={tempOk} onChange={(e) => setTempOk(e.target.checked)} />
          <Thermometer className="h-4 w-4 text-sky-600" /> Arrived at the right temperature
        </label>
      ) : null}
      <Button type="submit" disabled={busy || !number.trim()}>
        <PackageCheck className="h-4 w-4" /> {busy ? "Checking in…" : "Confirm check-in"}
      </Button>
    </form>
  );
}

function ReleaseForm({ booking, onDone }: { booking: PitstopBooking; onDone: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"release" | "code" | null>(null);

  const release = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("release");
    try {
      const done = await releasePackage(booking.id, code);
      showToast(`Released to ${booking.to_driver.name}. Storage ${money(done.fee)}.`, "success");
      setCode("");
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not release", "error");
      await onDone();
    } finally {
      setBusy(null);
    }
  };

  const newCode = async () => {
    setBusy("code");
    try {
      await sendNewCode(booking.id);
      showToast(`A new code was sent to ${booking.to_driver.name}`, "success");
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not send a new code", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <form onSubmit={release} className="space-y-3 rounded-xl border border-brand-500/30 bg-brand-500/5 p-4">
      <p className="text-sm font-semibold">Release to {booking.to_driver.name}</p>
      <p className="text-xs text-muted-foreground">Ask the driver for the 6-digit code from their transfer message. Check their name before you hand it over.</p>
      {booking.code_locked ? (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          Too many wrong codes. Send {booking.to_driver.name} a new code.
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor={`code-${booking.id}`}>Release code</Label>
          <Input
            id={`code-${booking.id}`}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            className="w-36 text-center font-mono text-lg tracking-[0.3em]"
            disabled={booking.code_locked}
          />
        </div>
        <Button type="submit" disabled={busy !== null || code.length !== 6 || booking.code_locked}>
          <KeyRound className="h-4 w-4" /> {busy === "release" ? "Checking…" : "Release package"}
        </Button>
        <Button type="button" variant="outline" onClick={() => void newCode()} disabled={busy !== null}>
          <RefreshCw className="h-4 w-4" /> {busy === "code" ? "Sending…" : "Send new code"}
        </Button>
      </div>
    </form>
  );
}

const PROBLEMS: { kind: ProblemKind; label: string }[] = [
  { kind: "capacity", label: "No space left" },
  { kind: "temperature", label: "Temperature problem" },
  { kind: "damaged", label: "Damaged package" },
  { kind: "late", label: "Driver did not come" },
  { kind: "other", label: "Other problem" },
];

function ProblemForm({ id, onDone }: { id: number; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<ProblemKind>("capacity");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reportBookingProblem(id, { kind, note: note.trim() || undefined });
      showToast("Problem reported. The System Admin, seller and drivers were told.", "success");
      await onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not report", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 sm:grid-cols-[200px_1fr_auto] sm:items-end">
      <div className="space-y-1.5">
        <Label htmlFor={`kind-${id}`}>What happened</Label>
        <Select id={`kind-${id}`} value={kind} onChange={(e) => setKind(e.target.value as ProblemKind)}>
          {PROBLEMS.map((p) => (
            <option key={p.kind} value={p.kind}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`note-${id}`}>Details (optional)</Label>
        <Input id={`note-${id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </div>
      <Button type="submit" variant="danger" disabled={busy}>
        {busy ? "Sending…" : "Report"}
      </Button>
    </form>
  );
}

function ResolveButton({ id, onDone }: { id: number; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await resolveBookingProblem(id);
          showToast("Problem closed", "success");
          await onDone();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not close the problem", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      Mark resolved
    </Button>
  );
}
