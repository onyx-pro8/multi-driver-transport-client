"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Warehouse } from "lucide-react";
import { BookingPill, CustodyLog, duration } from "@/components/pitstop/bookingUi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getBooking, getOrderBookings } from "@/lib/pitstopBookingApi";
import { money } from "@/lib/mdtmsLabels";
import type { CustodyEvent, PitstopBooking } from "@/types/pitstopBooking";

/**
 * Seller, buyer and admin view of the Pit-Stops on an order: where the package
 * may wait between drivers, its status, the storage fee and the custody log.
 * Hidden when the route has no Pit-Stop hand-over.
 */
export function OrderPitstopCard({ orderId }: { orderId: number }) {
  const [items, setItems] = useState<PitstopBooking[] | null>(null);

  const load = useCallback(() => {
    getOrderBookings(orderId)
      .then(setItems)
      .catch(() => setItems([]));
  }, [orderId]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (!items || items.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Warehouse className="h-4 w-4 text-primary" /> Pit-Stop hand-over
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-5 pt-0">
        <p className="text-sm text-muted-foreground">
          If the next driver is late, the package waits at a Pit-Stop. Only the next driver gets the code to collect it.
        </p>
        {items.map((b) => (
          <BookingRow key={b.id} booking={b} />
        ))}
      </CardContent>
    </Card>
  );
}

function BookingRow({ booking: b }: { booking: PitstopBooking }) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<CustodyEvent[] | null>(null);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && events === null) {
      try {
        setEvents((await getBooking(b.id)).events ?? []);
      } catch {
        setEvents([]);
      }
    }
  };

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{b.storage.name}</p>
          <p className="truncate text-xs text-muted-foreground">{b.storage.address}</p>
        </div>
        <BookingPill booking={b} />
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
        <span>{b.from_driver.name}</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
        <span>{b.to_driver.name}</span>
        <span className="ml-auto font-mono text-xs text-muted-foreground">{b.package_number}</span>
      </p>
      {b.problem_note && b.problem ? <p className="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">{b.problem_note}</p> : null}
      {b.stored_at || b.released_at ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {b.stored_at ? (
            <>
              <dt className="text-muted-foreground">Stored</dt>
              <dd className="text-right">{new Date(b.stored_at).toLocaleString(undefined, { hour: "numeric", minute: "2-digit", month: "short", day: "numeric" })}</dd>
            </>
          ) : null}
          {b.released_at ? (
            <>
              <dt className="text-muted-foreground">Waited</dt>
              <dd className="text-right">{duration(b.stored_at, b.released_at)}</dd>
              <dt className="text-muted-foreground">Storage fee</dt>
              <dd className="text-right font-semibold">
                {money(b.fee)} <span className="font-normal text-muted-foreground">({b.hours_billed} h × {money(b.rate_per_hour)})</span>
              </dd>
            </>
          ) : b.fee_so_far != null ? (
            <>
              <dt className="text-muted-foreground">Fee so far</dt>
              <dd className="text-right">{money(b.fee_so_far)}</dd>
            </>
          ) : null}
        </dl>
      ) : null}
      <button
        type="button"
        onClick={() => void toggle()}
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        aria-expanded={open}
      >
        Custody log <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? <div className="mt-3">{events === null ? <p className="text-xs text-muted-foreground">Loading…</p> : <CustodyLog events={events} />}</div> : null}
    </div>
  );
}
