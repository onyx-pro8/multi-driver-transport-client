"use client";

import L from "leaflet";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { pointAlongPath, splitAtDateLine, useLegPath, wrapPoint, type LegMode } from "@/components/map/RouteLegPolyline";
import type { DeliveryLeg, DeliveryStop, LegState, TrackedDelivery } from "@/types/dashboard";

const LEG_STYLE: Record<LegState, L.PathOptions> = {
  done: { color: "#2ea043", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" },
  carrying: { color: "#d29922", weight: 6, opacity: 1, lineCap: "round", lineJoin: "round" },
  waiting: { color: "#8b949e", weight: 4, opacity: 0.85, dashArray: "8 10", lineCap: "round", lineJoin: "round" },
};

const STOP_TEXT: Record<DeliveryStop["kind"], string> = {
  pickup: "Pick-up",
  handover: "Hand-over",
  pitstop: "Pit-Stop",
  dropoff: "Delivery",
};

/** How each leg travels, in words. */
export const MODE_TEXT: Record<LegMode, string> = { land: "Road", sea: "Sea", air: "Air" };

const STATE_TEXT: Record<LegState, string> = { done: "done", carrying: "carrying it now", waiting: "not started" };

const svg = (size: number, body: string) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const PITSTOP_BODY = '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8"/>';
/** Lucide truck, ship and plane, drawn on the map where each leg travels. */
const MODE_BODY: Record<LegMode, string> = {
  land: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  sea: '<path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  air: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
};

/** The same icons as markup, for legends and lists outside the map. */
export function modeIconSvg(mode: LegMode, size = 14): string {
  return svg(size, MODE_BODY[mode]);
}

function stopIcon(stop: DeliveryStop, n: number, here: boolean) {
  const text =
    stop.kind === "pickup"
      ? "A"
      : stop.kind === "dropoff"
        ? "B"
        : stop.kind === "pitstop"
          ? svg(13, PITSTOP_BODY)
          : stop.hub
            ? svg(13, MODE_BODY[stop.hub])
            : String(n);
  const size = stop.kind === "handover" ? 26 : 30;
  return L.divIcon({
    className: `mdtms-track-stop mdtms-track-stop--${stop.kind}${stop.hub ? " mdtms-track-stop--hub" : ""}${here ? " is-here" : ""}`,
    html: `<span class="mdtms-track-stop__body">${text}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** What carries the package now: a truck on the road, a ship at sea, a plane in the air. */
const carrierIcon = (mode: LegMode) =>
  L.divIcon({
    className: "mdtms-track-truck",
    html: `<span class="mdtms-track-truck__body">${svg(16, MODE_BODY[mode])}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

/** How a leg not being carried right now travels, coloured by whether it is done. */
const modeIcon = (mode: LegMode, state: LegState) =>
  L.divIcon({
    className: `mdtms-track-mode mdtms-track-mode--${state}`,
    html: `<span class="mdtms-track-mode__body">${svg(13, MODE_BODY[mode])}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

function stopTitle(stop: DeliveryStop): string {
  if (stop.kind === "handover" && stop.hub) return stop.hub === "sea" ? "Port hand-over" : "Airport hand-over";
  return STOP_TEXT[stop.kind];
}

function extensionText(leg: DeliveryLeg): string | null {
  if (!leg.extension) return null;
  const km = leg.extension.km != null ? `${leg.extension.km.toFixed(1)} km ` : "";
  const fee = leg.extension.fee ? ` (+$${leg.extension.fee.toFixed(2)})` : "";
  return `Drives ${km}outside their zone to close a gap${fee}`;
}

type Placed = DeliveryStop & { lat: number; lng: number; index: number };

function FitRoute({ points, id }: { points: [number, number][]; id: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15 });
    // Refit when another delivery is chosen or a leg's path arrives, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, map]);
  return null;
}

/**
 * The route of one delivery: its stops, each leg coloured by progress with a
 * truck, ship or plane showing how it travels, and where the package is now.
 */
/** What the map needs of a delivery: its stops, legs and where the package is. */
export type MapDelivery = Pick<TrackedDelivery, "order_id" | "stops" | "legs" | "current_stop" | "stage" | "route_purpose">;

export function DeliveryMap({ delivery, height = "100%" }: { delivery: MapDelivery | null; height?: number | string }) {
  const stops = useMemo<Placed[]>(
    () =>
      (delivery?.stops ?? [])
        .map((s, index) => ({ ...s, index }))
        .filter((s): s is Placed => s.lat != null && s.lng != null),
    [delivery]
  );
  const center: [number, number] = stops[0] ? [stops[0].lat, stops[0].lng] : [43.6532, -79.3832];

  // Each leg reports the path it found, so the whole route fits in view (a sea
  // lane can swing well past its two ports).
  const [paths, setPaths] = useState<Record<number, [number, number][]>>({});
  const routeKey = delivery ? `${delivery.order_id}-${delivery.route_purpose ?? ""}` : "";
  useEffect(() => setPaths({}), [routeKey]);
  const onPath = useCallback((index: number, path: [number, number][]) => {
    setPaths((prev) => (prev[index] === path ? prev : { ...prev, [index]: path }));
  }, []);
  const fitPoints = useMemo(() => {
    const points = stops.map((s) => [s.lat, s.lng] as [number, number]);
    for (const path of Object.values(paths)) points.push(...path);
    return points;
  }, [stops, paths]);

  const legs = (delivery?.legs ?? []).map((leg) => {
    const a = stops.find((s) => s.index === leg.index);
    const b = stops.find((s) => s.index === leg.index + 1);
    return a && b ? { leg, from: a, to: b } : null;
  });

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ height }}>
      <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {delivery ? <FitRoute points={fitPoints} id={`${routeKey}:${Object.keys(paths).length}`} /> : null}
        {legs.map((l) => {
          if (!l) return null;
          const mode = l.leg.mode ?? "land";
          const extension = extensionText(l.leg);
          return (
            <TrackLeg
              key={`leg-${routeKey}-${l.leg.index}`}
              index={l.leg.index}
              from={l.from}
              to={l.to}
              mode={mode}
              state={l.leg.state}
              onPath={onPath}
              tooltip={
                <div className="text-xs">
                  <div className="font-semibold">
                    Leg {l.leg.index + 1} · {MODE_TEXT[mode]}
                  </div>
                  <div>
                    {l.leg.driver_name || "Driver"} · {STATE_TEXT[l.leg.state]}
                  </div>
                  {extension ? <div className="text-amber-700 dark:text-amber-300">{extension}</div> : null}
                </div>
              }
            />
          );
        })}
        {stops.map((s) => (
          <Marker
            key={`stop-${s.index}`}
            position={[s.lat, s.lng]}
            icon={stopIcon(s, s.index, delivery?.current_stop === s.index)}
            zIndexOffset={s.kind === "handover" ? 300 : 500}
          >
            <Tooltip direction="top" offset={[0, -14]}>
              <div className="text-xs">
                <div className="font-semibold">{stopTitle(s)}</div>
                <div>{s.label}</div>
                {s.backup_pitstop ? <div className="text-muted-foreground">If the next driver is late: {s.backup_pitstop}</div> : null}
                {delivery?.current_stop === s.index && delivery.stage !== "delivered" ? <div>The package is here</div> : null}
              </div>
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

/**
 * One leg of the delivery: along the roads, a sea lane or a flight arc, with a
 * truck, ship or plane halfway along it. The one being carried now is larger.
 */
function TrackLeg({
  index,
  from,
  to,
  mode,
  state,
  tooltip,
  onPath,
}: {
  index: number;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  mode: LegMode;
  state: LegState;
  tooltip: ReactNode;
  onPath: (index: number, path: [number, number][]) => void;
}) {
  const path = useLegPath(from, to, mode);
  useEffect(() => {
    if (path) onPath(index, path);
  }, [index, path, onPath]);
  if (!path) return null;
  const halfway = pointAlongPath(path, 0.5);
  const badgeAt = halfway ? wrapPoint(halfway) : null;
  return (
    <>
      <Polyline positions={splitAtDateLine(path)} pathOptions={LEG_STYLE[state]}>
        <Tooltip sticky>{tooltip}</Tooltip>
      </Polyline>
      {badgeAt ? (
        <Marker
          position={badgeAt}
          icon={state === "carrying" ? carrierIcon(mode) : modeIcon(mode, state)}
          zIndexOffset={state === "carrying" ? 1000 : 200}
        >
          <Tooltip direction="top" offset={[0, state === "carrying" ? -16 : -12]}>
            {tooltip}
          </Tooltip>
        </Marker>
      ) : null}
    </>
  );
}
