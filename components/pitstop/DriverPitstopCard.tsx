"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, LogIn, Warehouse } from "lucide-react";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { dropOffPackage, reportBookingProblem } from "@/lib/pitstopBookingApi";
import { showToast } from "@/lib/toast";
import type { DriverHandoverBooking, DriverSegmentView } from "@/types/inbox";
import type { ProblemKind } from "@/types/pitstopBooking";

const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) : "—";

const PILL: Record<DriverHandoverBooking["status"], { tone: StatusTone; label: string }> = {
  reserved: { tone: "neutral", label: "Booked" },
  dropped_off: { tone: "waiting", label: "Dropped off" },
  stored: { tone: "success", label: "Stored" },
  released: { tone: "done", label: "Collected" },
  not_needed: { tone: "neutral", label: "Not needed" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

const isOpen = (b: DriverHandoverBooking) => b.status === "reserved" || b.status === "dropped_off" || b.status === "stored";

/**
 * Driver: the Pit-Stop at either end of this segment. The driver handing over
 * can leave the package there when the next driver is late; the next driver
 * collects it with the release code from their transfer message.
 */
export function DriverPitstopCard({ view, onChanged }: { view: DriverSegmentView; onChanged: () => Promise<void> }) {
  const { giving, taking } = view.handover_bookings;
  if (!giving && !taking) return null;
  return (
    <>
      {taking ? <TakingCard booking={taking} /> : null}
      {giving ? <GivingCard booking={giving} legStatus={view.leg_status} onChanged={onChanged} /> : null}
    </>
  );
}

function Header({ title, booking }: { title: string; booking: DriverHandoverBooking }) {
  const pill = booking.problem && isOpen(booking) ? { tone: "danger" as StatusTone, label: booking.problem } : PILL[booking.status];
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Warehouse className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="font-semibold">{booking.pitstop_name}</p>
        </div>
      </div>
      <StatusPill tone={pill.tone} dot>
        {pill.label}
      </StatusPill>
    </div>
  );
}

function TakingCard({ booking: b }: { booking: DriverHandoverBooking }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <Header title={`Collect from ${b.other_driver}`} booking={b} />
        <p className="text-xs text-muted-foreground">{b.pitstop_address}</p>
        {b.status === "reserved" ? (
          <p className="text-sm text-muted-foreground">If you are late, {b.other_driver} may leave the package here for you.</p>
        ) : null}
        {b.status === "dropped_off" ? (
          <p className="text-sm">
            {b.other_driver} left <span className="font-mono">{b.package_number}</span> here at {time(b.dropped_at)}. You get a release code once the
            Pit-Stop checks it in.
          </p>
        ) : null}
        {b.status === "stored" ? (
          <>
            <p className="text-sm">
              <span className="font-mono font-medium">{b.package_number}</span> is waiting for you. Give the Pit-Stop the release code from your
              transfer message.
            </p>
            <Link
              href="/inbox?tab=transfer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <KeyRound className="h-4 w-4" /> See my release code
            </Link>
          </>
        ) : null}
        {b.status === "released" ? <p className="text-sm text-muted-foreground">You collected it at {time(b.released_at)}.</p> : null}
        {b.status === "not_needed" ? <p className="text-sm text-muted-foreground">{b.other_driver} handed it to you directly.</p> : null}
        {isOpen(b) ? <ProblemButton booking={b} /> : null}
      </CardContent>
    </Card>
  );
}

function GivingCard({
  booking: b,
  legStatus,
  onChanged,
}: {
  booking: DriverHandoverBooking;
  legStatus: DriverSegmentView["leg_status"];
  onChanged: () => Promise<void>;
}) {
  const [condition, setCondition] = useState<"good" | "damaged">("good");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(false);
  const carrying = legStatus === "picked_up" || legStatus === "in_transit";

  const leave = async () => {
    setBusy(true);
    try {
      await dropOffPackage(b.id, { condition, note: note.trim() || undefined });
      showToast(`Left at ${b.pitstop_name}. The Pit-Stop will check it in.`, "success");
      setForm(false);
      await onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not drop it off", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <Header title={`If ${b.other_driver} is late`} booking={b} />
        <p className="text-xs text-muted-foreground">{b.pitstop_address}</p>
        {b.status === "reserved" ? (
          <>
            <p className="text-sm text-muted-foreground">
              Hand-over is planned for {time(b.expected_at)}. If {b.other_driver} does not come, leave{" "}
              <span className="font-mono text-foreground">{b.package_number}</span> here.
            </p>
            {!carrying ? (
              <p className="text-xs text-muted-foreground">You can leave it once you have picked the package up.</p>
            ) : form ? (
              <div className="space-y-3 rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Condition</span>
                  <ChoiceChip active={condition === "good"} onClick={() => setCondition("good")}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Good
                  </ChoiceChip>
                  <ChoiceChip active={condition === "damaged"} onClick={() => setCondition("damaged")}>
                    <AlertTriangle className="h-3.5 w-3.5" /> Damaged
                  </ChoiceChip>
                </div>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the Pit-Stop (optional)" maxLength={500} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void leave()} disabled={busy}>
                    <LogIn className="h-4 w-4" /> {busy ? "Saving…" : "I left it here"}
                  </Button>
                  <Button variant="ghost" onClick={() => setForm(false)} disabled={busy}>
                    Back
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setForm(true)}>
                <LogIn className="h-4 w-4" /> Leave at Pit-Stop
              </Button>
            )}
          </>
        ) : null}
        {b.status === "dropped_off" ? (
          <p className="text-sm">You left it at {time(b.dropped_at)}. The Pit-Stop will check it in and send {b.other_driver} the code.</p>
        ) : null}
        {b.status === "stored" ? (
          <p className="text-sm">Checked in at {time(b.stored_at)}. {b.other_driver} has the code to collect it. Your part is done.</p>
        ) : null}
        {b.status === "released" ? <p className="text-sm text-muted-foreground">{b.other_driver} collected it at {time(b.released_at)}.</p> : null}
        {b.status === "not_needed" ? <p className="text-sm text-muted-foreground">You handed it to {b.other_driver} directly.</p> : null}
        {isOpen(b) ? <ProblemButton booking={b} /> : null}
      </CardContent>
    </Card>
  );
}

const PROBLEMS: { kind: ProblemKind; label: string }[] = [
  { kind: "capacity", label: "Pit-Stop is full or closed" },
  { kind: "late", label: "Nobody came" },
  { kind: "damaged", label: "Package is damaged" },
  { kind: "temperature", label: "Temperature problem" },
  { kind: "other", label: "Something else" },
];

function ProblemButton({ booking }: { booking: DriverHandoverBooking }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ProblemKind>("capacity");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (booking.problem || sent) {
    return <p className="text-xs text-red-700 dark:text-red-300">The System Admin has been told and will help sort it out.</p>;
  }
  if (!open) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Report a problem
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
      <Select value={kind} onChange={(e) => setKind(e.target.value as ProblemKind)} aria-label="What happened">
        {PROBLEMS.map((p) => (
          <option key={p.kind} value={p.kind}>
            {p.label}
          </option>
        ))}
      </Select>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Details (optional)" maxLength={500} />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await reportBookingProblem(booking.id, { kind, note: note.trim() || undefined });
              setSent(true);
              showToast("Problem reported", "success");
            } catch (err) {
              showToast(err instanceof Error ? err.message : "Could not report", "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Sending…" : "Report"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
