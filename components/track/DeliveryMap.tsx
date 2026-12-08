"use client";

import L from "leaflet";
import { type ReactNode, useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { pointAlongPath, splitAtDateLine, useLegPath, wrapPoint, type LegMode } from "@/components/map/RouteLegPolyline";
import type { DeliveryStop, LegState, TrackedDelivery } from "@/types/dashboard";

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

const PITSTOP_SVG =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8"/></svg>';
const TRUCK_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';

function stopIcon(stop: DeliveryStop, n: number, here: boolean) {
  const text = stop.kind === "pickup" ? "A" : stop.kind === "dropoff" ? "B" : stop.kind === "pitstop" ? PITSTOP_SVG : String(n);
  const size = stop.kind === "handover" ? 26 : 30;
  return L.divIcon({
    className: `mdtms-track-stop mdtms-track-stop--${stop.kind}${here ? " is-here" : ""}`,
    html: `<span class="mdtms-track-stop__body">${text}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const SHIP_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>';
const PLANE_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>';

/** What carries the package now: a truck on the road, a ship at sea, a plane in the air. */
const truckIcon = (mode: LegMode = "land") =>
  L.divIcon({
    className: "mdtms-track-truck",
    html: `<span class="mdtms-track-truck__body">${mode === "sea" ? SHIP_SVG : mode === "air" ? PLANE_SVG : TRUCK_SVG}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

type Placed = DeliveryStop & { lat: number; lng: number; index: number };

function FitRoute({ points, id }: { points: [number, number][]; id: number }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(L.latLngBounds(points), { padding: [56, 56], maxZoom: 15 });
    // Refit when another delivery is chosen, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, map]);
  return null;
}

/** The route of one delivery: its stops, each leg coloured by progress, and where the package is now. */
export function DeliveryMap({ delivery, height = "100%" }: { delivery: TrackedDelivery | null; height?: number | string }) {
  const stops = useMemo<Placed[]>(
    () =>
      (delivery?.stops ?? [])
        .map((s, index) => ({ ...s, index }))
        .filter((s): s is Placed => s.lat != null && s.lng != null),
    [delivery]
  );
  const points = stops.map((s) => [s.lat, s.lng] as [number, number]);
  const center: [number, number] = points[0] ?? [43.6532, -79.3832];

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
        {delivery ? <FitRoute points={points} id={delivery.order_id} /> : null}
        {legs.map((l) =>
          l ? (
            <TrackLeg
              key={`leg-${l.leg.index}`}
              from={l.from}
              to={l.to}
              mode={l.leg.mode ?? "land"}
              style={LEG_STYLE[l.leg.state]}
              tooltip={
                <>
                  Leg {l.leg.index + 1}: {l.leg.driver_name}
                  {l.leg.state === "done" ? " · done" : l.leg.state === "carrying" ? " · carrying it now" : " · not started"}
                </>
              }
              truck={
                l.leg.state === "carrying" ? (
                  <Tooltip direction="top" offset={[0, -16]}>
                    <div className="text-xs">
                      <div className="font-semibold">{l.leg.driver_name}</div>
                      <div>
                        Carrying it on leg {l.leg.index + 1} of {delivery?.legs.length}
                      </div>
                    </div>
                  </Tooltip>
                ) : null
              }
            />
          ) : null
        )}
        {stops.map((s) => (
          <Marker
            key={`stop-${s.index}`}
            position={[s.lat, s.lng]}
            icon={stopIcon(s, s.index, delivery?.current_stop === s.index)}
            zIndexOffset={s.kind === "handover" ? 0 : 500}
          >
            <Tooltip direction="top" offset={[0, -14]}>
              <div className="text-xs">
                <div className="font-semibold">{STOP_TEXT[s.kind]}</div>
                <div>{s.label}</div>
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
 * One leg of the delivery: along the roads, a sea lane or a flight arc, with
 * the truck halfway along the real path while this leg is being carried.
 */
function TrackLeg({
  from,
  to,
  mode,
  style,
  tooltip,
  truck,
}: {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  mode: LegMode;
  style: L.PathOptions;
  tooltip: ReactNode;
  truck: ReactNode;
}) {
  const path = useLegPath(from, to, mode);
  if (!path) return null;
  const halfway = truck ? pointAlongPath(path, 0.5) : null;
  const truckAt = halfway ? wrapPoint(halfway) : null;
  return (
    <>
      <Polyline positions={splitAtDateLine(path)} pathOptions={style}>
        <Tooltip sticky>{tooltip}</Tooltip>
      </Polyline>
      {truckAt ? (
        <Marker position={truckAt} icon={truckIcon(mode)} zIndexOffset={1000}>
          {truck}
        </Marker>
      ) : null}
    </>
  );
}
