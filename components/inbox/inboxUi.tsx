"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";

/** Re-render on a timer so countdowns stay current. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** "Tue, Dec 8, 12:30 PM" in the viewer's time. */
export function when(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "12:30 PM" only. */
export function clock(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** How long ago, in plain words. */
export function ago(iso: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Time left to answer, as a pill: amber while there is time, red near the end. */
export function Countdown({ expiresAt, now }: { expiresAt: string | null; now: number }) {
  if (!expiresAt) return null;
  const minutes = Math.ceil((new Date(expiresAt).getTime() - now) / 60_000);
  if (minutes <= 0) {
    return (
      <StatusPill tone="danger" dot>
        Time is up
      </StatusPill>
    );
  }
  const text = minutes >= 120 ? `${Math.floor(minutes / 60)} h left` : `${minutes} min left`;
  return (
    <StatusPill tone={minutes <= 5 ? "danger" : "waiting"}>
      <Clock className="h-3 w-3" /> {text}
    </StatusPill>
  );
}

/** The Draft's message code and number, e.g. SEGMENT-COST-REQUEST #12-1. */
export function DraftCode({ code, number, unread }: { code: string; number: string; unread?: boolean }) {
  return (
    <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {unread ? <span className="h-2 w-2 rounded-full bg-primary" aria-label="New" /> : null}
      <span>{code}</span>
      <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] tracking-normal text-foreground">#{number}</span>
    </p>
  );
}

/** From → to, with the driver's own end highlighted. */
export function SegmentLine({ from, to, className }: { from: string; to: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-medium", className)}>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-primary" />
        {from}
      </span>
      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-charcoal dark:bg-white/80" />
        {to}
      </span>
    </span>
  );
}

/** Small "label: value" fact used in cards. */
export function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

/** The value for a datetime-local input, in the viewer's time. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
