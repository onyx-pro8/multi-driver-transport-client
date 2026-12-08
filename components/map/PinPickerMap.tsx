"use client";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

export interface PinPickerMapProps {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
  /** Where to look when no pin is set yet. */
  fallback?: { lat: number; lng: number };
  height?: number;
  disabled?: boolean;
}

const pinIcon = L.divIcon({
  className: "mdtms-pin",
  html: `<span class="mdtms-pin__dot"></span>`,
  iconSize: [28, 36],
  iconAnchor: [14, 34],
});

function ClickToPlace({ onPick, disabled }: { onPick: (lat: number, lng: number) => void; disabled?: boolean }) {
  useMapEvents({
    click(event) {
      if (!disabled) onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function FollowPin({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lng == null) return;
    const zoom = Math.max(map.getZoom(), 15);
    map.setView([lat, lng], zoom, { animate: true });
  }, [lat, lng, map]);
  return null;
}

/** Click the map, or drag the pin, to set an exact GPS location. */
export function PinPickerMap({
  lat,
  lng,
  onPick,
  fallback = { lat: 43.6532, lng: -79.3832 },
  height = 320,
  disabled,
}: PinPickerMapProps) {
  const hasPin = lat != null && lng != null;
  const center = useMemo<[number, number]>(
    () => (hasPin ? [lat!, lng!] : [fallback.lat, fallback.lng]),
    // Only the first render decides the initial view; FollowPin moves it later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border" style={{ height }}>
      <MapContainer center={center} zoom={hasPin ? 15 : 11} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickToPlace onPick={onPick} disabled={disabled} />
        <FollowPin lat={lat} lng={lng} />
        {hasPin ? (
          <Marker
            position={[lat!, lng!]}
            icon={pinIcon}
            draggable={!disabled}
            eventHandlers={{
              dragend(event) {
                const point = (event.target as L.Marker).getLatLng();
                onPick(point.lat, point.lng);
              },
            }}
          />
        ) : null}
      </MapContainer>
      {!hasPin ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] mx-auto w-fit rounded-full bg-charcoal/85 px-3 py-1.5 text-xs font-medium text-white shadow-float">
          Click the map to drop the pin
        </div>
      ) : null}
    </div>
  );
}
