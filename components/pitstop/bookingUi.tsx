"use client";

import { CheckCircle2, CircleAlert, KeyRound, LogIn, LogOut, PackageCheck, PackageX, RefreshCw, ShieldCheck, Warehouse } from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";
import type { BookingTone, CustodyEvent, PitstopBooking } from "@/types/pitstopBooking";

/** Provider colours from the design: green = stored, yellow = waiting, red = problem. */
const TONE: Record<BookingTone, StatusTone> = {
  incoming: "neutral",
  action: "waiting",
  stored: "success",
  waiting: "waiting",
  problem: "danger",
  done: "done",
};

export function bookingTone(b: Pick<PitstopBooking, "tone" | "status">): StatusTone {
  if (b.tone === "done" && b.status !== "released") return "neutral";
  return TONE[b.tone];
}

/** What sellers, buyers and drivers read about a hand-over at a Pit-Stop. */
export function customerLabel(b: Pick<PitstopBooking, "status" | "problem" | "to_driver">): string {
  if (b.problem && (b.status === "reserved" || b.status === "dropped_off" || b.status === "stored")) return b.problem;
  switch (b.status) {
    case "reserved":
      return "Booked in case of delay";
    case "dropped_off":
      return "Left at the Pit-Stop";
    case "stored":
      return `Stored for ${b.to_driver.name}`;
    case "released":
      return `Collected by ${b.to_driver.name}`;
    case "not_needed":
      return "Handed over directly";
    default:
      return "Cancelled";
  }
}

export function BookingPill({ booking, provider = false }: { booking: PitstopBooking; provider?: boolean }) {
  return (
    <StatusPill tone={bookingTone(booking)} dot>
      {provider ? booking.label : customerLabel(booking)}
    </StatusPill>
  );
}

/** Left border colour that matches the status, for list rows and tiles. */
export function toneBorder(tone: BookingTone): string {
  switch (tone) {
    case "stored":
      return "border-l-brand-500";
    case "action":
    case "waiting":
      return "border-l-amber-500";
    case "problem":
      return "border-l-red-500";
    case "done":
      return "border-l-charcoal dark:border-l-white/60";
    default:
      return "border-l-border";
  }
}

const EVENTS: Record<string, { label: string; icon: typeof Warehouse; tone?: string }> = {
  reserved: { label: "Pit-Stop booked", icon: Warehouse },
  dropped_off: { label: "Dropped off by the driver", icon: LogIn },
  checked_in: { label: "Checked in by the Pit-Stop", icon: PackageCheck, tone: "text-primary" },
  wrong_code: { label: "Wrong release code", icon: KeyRound, tone: "text-amber-600 dark:text-amber-400" },
  code_resent: { label: "New release code sent", icon: RefreshCw },
  released: { label: "Released to the next driver", icon: LogOut, tone: "text-primary" },
  not_needed: { label: "Not needed: handed over directly", icon: CheckCircle2 },
  cancelled: { label: "Booking cancelled", icon: PackageX },
  problem: { label: "Problem reported", icon: CircleAlert, tone: "text-red-600 dark:text-red-400" },
  problem_resolved: { label: "Problem resolved", icon: ShieldCheck, tone: "text-primary" },
};

/** Append-only custody log: who held the package, and when. */
export function CustodyLog({ events }: { events: CustodyEvent[] }) {
  if (events.length === 0) return <p className="text-xs text-muted-foreground">Nothing recorded yet.</p>;
  return (
    <ol className="relative space-y-3 border-l border-border pl-5">
      {events.map((e) => {
        const meta = EVENTS[e.event] ?? { label: e.event.replace(/_/g, " "), icon: Warehouse };
        const Icon = meta.icon;
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[29px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-card ring-1 ring-border">
              <Icon className={cn("h-2.5 w-2.5 text-muted-foreground", meta.tone)} />
            </span>
            <p className="text-sm font-medium">{meta.label}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(e.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {e.actor_name ? ` · ${e.actor_name}` : ""}
            </p>
            {e.note ? <p className="mt-0.5 text-xs text-muted-foreground">{e.note}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** "2 h 15 min" between two times. */
export function duration(fromIso: string | null, toIso: string | number | null): string {
  if (!fromIso || toIso == null) return "—";
  const minutes = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
