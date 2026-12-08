"use client";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { PitStopStorage, Temperature } from "@/types/mdtms";

export interface PitStopMapProps {
  storages: PitStopStorage[];
  selectedId?: number | null;
  onSelect?: (id: number) => void;
  /** The searcher's point (a "you are here" dot). */
  origin?: { lat: number; lng: number } | null;
  height?: number | string;
}

const TEMPERATURE_CLASS: Record<Temperature, string> = {
  normal: "mdtms-stop--normal",
  chilled: "mdtms-stop--chilled",
  frozen: "mdtms-stop--frozen",
};

function stopIcon(storage: PitStopStorage, selected: boolean) {
  return L.divIcon({
    className: `mdtms-stop ${TEMPERATURE_CLASS[storage.temperature]}${selected ? " is-selected" : ""}`,
    html: `<span class="mdtms-stop__body"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8"/><path d="M7 17h10"/></svg></span>`,
    iconSize: selected ? [40, 40] : [32, 32],
    iconAnchor: selected ? [20, 20] : [16, 16],
  });
}

function FitToStops({
  storages,
  origin,
}: {
  storages: PitStopStorage[];
  origin?: { lat: number; lng: number } | null;
}) {
  const map = useMap();
  const key = storages.map((s) => s.id).join(",") + (origin ? `@${origin.lat},${origin.lng}` : "");
  useEffect(() => {
    const points: [number, number][] = storages
      .filter((s) => s.lat != null && s.lng != null)
      .map((s) => [s.lat!, s.lng!]);
    if (origin) points.push([origin.lat, origin.lng]);
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    // Refit only when the set of stops changes, not on every selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function FocusSelected({ storage }: { storage?: PitStopStorage }) {
  const map = useMap();
  useEffect(() => {
    if (storage?.lat == null || storage.lng == null) return;
    map.panTo([storage.lat, storage.lng], { animate: true });
  }, [storage?.id, storage?.lat, storage?.lng, map]);
  return null;
}

/** Approved Pit-Stop storage on a map, coloured by temperature. */
export function PitStopMap({ storages, selectedId, onSelect, origin, height = 420 }: PitStopMapProps) {
  const placed = useMemo(() => storages.filter((s) => s.lat != null && s.lng != null), [storages]);
  const selected = placed.find((s) => s.id === selectedId);
  const center: [number, number] = placed[0]
    ? [placed[0].lat!, placed[0].lng!]
    : origin
      ? [origin.lat, origin.lng]
      : [43.6532, -79.3832];

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl" style={{ height }}>
      <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToStops storages={placed} origin={origin} />
        <FocusSelected storage={selected} />
        {origin ? (
          <CircleMarker
            center={[origin.lat, origin.lng]}
            radius={8}
            pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#0969da", fillOpacity: 1 }}
          >
            <Tooltip direction="top">Search point</Tooltip>
          </CircleMarker>
        ) : null}
        {placed.map((storage) => (
          <Marker
            key={storage.id}
            position={[storage.lat!, storage.lng!]}
            icon={stopIcon(storage, storage.id === selectedId)}
            zIndexOffset={storage.id === selectedId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect?.(storage.id) }}
          >
            <Tooltip direction="top" offset={[0, -14]}>
              <div className="text-xs">
                <div className="font-semibold">{storage.name}</div>
                <div>{storage.company_name}</div>
              </div>
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
