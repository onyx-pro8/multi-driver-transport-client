"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Plane, Route as RouteIcon, Ship, Truck } from "lucide-react";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { MapLegend } from "@/components/track/deliveryUi";
import type { MapDelivery } from "@/components/track/DeliveryMap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { getOrderRouteMap } from "@/lib/dashboardApi";
import { cn } from "@/lib/utils";
import type { DeliveryLeg, DeliveryStop, LegState, OrderRouteMap, TrackedDelivery } from "@/types/dashboard";

const DeliveryMap = dynamic(() => import("@/components/track/DeliveryMap").then((m) => m.DeliveryMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
});

type Mode = NonNullable<DeliveryLeg["mode"]>;

const MODE: Record<Mode, { label: string; Icon: typeof Truck }> = {
  land: { label: "Road", Icon: Truck },
  sea: { label: "Sea", Icon: Ship },
  air: { label: "Air", Icon: Plane },
};

const LEG_STATE: Record<LegState, { label: string; tone: StatusTone; badge: string }> = {
  done: { label: "Done", tone: "success", badge: "bg-[#2ea043] text-white" },
  carrying: { label: "Carrying it now", tone: "transit", badge: "bg-[#d29922] text-[#171a17]" },
  waiting: { label: "Not started", tone: "neutral", badge: "bg-muted text-muted-foreground ring-1 ring-inset ring-border" },
};

const purposeKey = (r: TrackedDelivery) => r.route_purpose ?? "standard";

/** A short place name: "1001 Biscayne Blvd, Miami" rather than the full geocoded address. */
function shortPlace(label: string): string {
  const parts = label.split(",").map((p) => p.trim()).filter(Boolean);
  const short = parts.slice(0, /^\d+$/.test(parts[1] ?? "") ? 3 : 2).join(", ");
  return short.length > 48 ? `${short.slice(0, 47)}…` : short || label;
}

function routePill(route: TrackedDelivery | null): { label: string; tone: StatusTone } {
  if (!route) return { label: "No route yet", tone: "neutral" };
  if (route.stage === "delivered") return { label: route.route_purpose === "payment" ? "Payment delivered" : "Delivered", tone: "done" };
  if (route.route_status && route.route_status !== "confirmed") return { label: "Drivers asked", tone: "waiting" };
  if (route.stage === "on_the_way") return { label: "On the way", tone: "transit" };
  return { label: "Scheduled", tone: "success" };
}

/**
 * The order's route on a map, in any status: each leg drawn the way it travels
 * (roads, a sea lane or a flight arc) with a truck, ship or plane on it, who
 * carries it and how far the package has come. Before a route is chosen it
 * shows where the goods start and end. With `costsHref`, a link leads to the
 * route's costs on the Routes page.
 */
export function OrderRouteCard({
  orderId,
  refreshSignal,
  costsHref,
}: {
  orderId: number;
  refreshSignal?: unknown;
  costsHref?: string;
}) {
  const [data, setData] = useState<OrderRouteMap | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getOrderRouteMap(orderId)
      .then((next) => {
        if (cancelled) return;
        setData(next);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the route");
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, refreshSignal]);

  const routes = useMemo(() => data?.routes ?? [], [data]);
  // A Pay-for-Freight order opens on whichever of its two routes is moving now.
  const active =
    routes.find((r) => r.stage === "on_the_way") ?? routes.find((r) => r.stage !== "delivered") ?? routes[0] ?? null;
  const route = routes.find((r) => purposeKey(r) === picked) ?? active;

  const mapDelivery = useMemo<MapDelivery | null>(() => {
    if (route) return route;
    if (!data) return null;
    // No route yet: just the two ends.
    return { order_id: data.order_id, stops: [data.seller, data.buyer], legs: [], current_stop: null, stage: "scheduled", route_purpose: null };
  }, [route, data]);

  const modes = useMemo(() => {
    const used = (route?.legs ?? []).map((l) => l.mode ?? "land");
    return used.filter((m, i) => used.indexOf(m) === i);
  }, [route]);
  const pill = routePill(route);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2">
            <RouteIcon className="h-4 w-4 text-primary" /> Route
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {route
              ? route.stage_label
              : data
                ? "No route chosen yet. The map shows where the goods start and end."
                : error || "Loading the route…"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusPill tone={pill.tone} dot>
            {pill.label}
          </StatusPill>
          {costsHref ? (
            <Link href={costsHref} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Costs on the Routes page <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5 pt-0">
        {routes.length > 1 ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which route to show">
            {routes.map((r) => (
              <ChoiceChip
                key={purposeKey(r)}
                active={route != null && purposeKey(route) === purposeKey(r)}
                onClick={() => setPicked(purposeKey(r))}
                className="px-3 py-1 text-[13px]"
              >
                {r.route_purpose === "payment" ? "Payment route" : "Goods route"}
                <span className="text-xs opacity-75">· {r.route_purpose === "payment" ? "buyer to seller" : "seller to buyer"}</span>
              </ChoiceChip>
            ))}
          </div>
        ) : null}

        <div className="h-[360px] overflow-hidden rounded-xl border border-border">
          {mapDelivery ? <DeliveryMap delivery={mapDelivery} /> : <div className="h-full w-full animate-pulse bg-muted" />}
        </div>
        {route ? <MapLegend modes={modes} /> : null}

        {route && route.legs.length > 0 ? (
          <ol className="space-y-2">
            {route.legs.map((leg) => (
              <LegRow key={leg.index} leg={leg} from={route.stops[leg.index]} to={route.stops[leg.index + 1]} />
            ))}
          </ol>
        ) : null}
      </CardContent>
    </Card>
  );
}

function LegRow({ leg, from, to }: { leg: DeliveryLeg; from?: DeliveryStop; to?: DeliveryStop }) {
  const mode = MODE[leg.mode ?? "land"];
  const state = LEG_STATE[leg.state];
  const ext = leg.extension;
  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-xl border border-border px-3 py-2.5",
        leg.state === "carrying" && "border-[#d29922]/50 bg-[#d29922]/5"
      )}
    >
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", state.badge)} aria-hidden>
        <mode.Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          Leg {leg.index + 1} · {mode.label}
          <span className="font-normal text-muted-foreground"> · {leg.driver_name || "Driver"}</span>
        </p>
        {from && to ? (
          <p className="truncate text-xs text-muted-foreground" title={`${from.label} → ${to.label}`}>
            {shortPlace(from.label)} → {shortPlace(to.label)}
          </p>
        ) : null}
        {ext ? (
          <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
            Drives {ext.km != null ? `${ext.km.toFixed(1)} km ` : ""}outside their zone to close a gap no zone covers
            {ext.fee ? ` (+$${ext.fee.toFixed(2)})` : ""}.
          </p>
        ) : null}
      </div>
      <StatusPill tone={state.tone} className="shrink-0">
        {state.label}
      </StatusPill>
    </li>
  );
}
