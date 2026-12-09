"use client";

import { Plane, Ship, Truck } from "lucide-react";
import type { StatusTone } from "@/components/ui/StatusPill";
import { normalizeTransportMode, TRANSPORT_MODE_META, type NormalizedTransportMode } from "@/lib/transportMode";
import { cn } from "@/lib/utils";
import { zoneRateDisplay } from "@/lib/zonePricing";
import { isZoneScheduleActive } from "@/lib/zoneSchedule";
import type { DriverZone } from "@/types";

export const MODE_ICONS = { land: Truck, air: Plane, sea: Ship } as const;

export type ModeFilter = "all" | NormalizedTransportMode;

export const MODE_FILTERS: { value: ModeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "land", label: "Land" },
  { value: "air", label: "Air" },
  { value: "sea", label: "Sea" },
];

export function zoneMode(zone: DriverZone): NormalizedTransportMode {
  return normalizeTransportMode(zone.transport_mode);
}

/** Off (turned off by the driver), open now, or closed now (outside its hours). */
export function zoneStatus(zone: DriverZone, now: Date): { tone: StatusTone; label: string } {
  if (!zone.available) return { tone: "neutral", label: "Off" };
  return isZoneScheduleActive(zone, now)
    ? { tone: "success", label: "Open now" }
    : { tone: "waiting", label: "Closed now" };
}

/** "$5.00 + $1.00/km", or "Own price" when the driver quotes each order. */
export function rateSummary(zone: DriverZone): string {
  if (zone.pricing_mode === "manual") return "Own price";
  const base = zoneRateDisplay(zone, "base_fee");
  const perKm = zoneRateDisplay(zone, "cost_per_km");
  if (base === "—" && perKm === "—") return "No rates";
  if (perKm === "—") return `${base} base`;
  if (base === "—") return perKm;
  return `${base} + ${perKm}`;
}

/** Departure → arrival terminal names of an air or sea zone. */
export function terminalsLabel(zone: DriverZone): string {
  const dep = zone.departure_hub?.name?.trim();
  const arr = zone.arrival_hub?.name?.trim();
  if (!dep && !arr) return "Terminals not set";
  return `${dep || "?"} → ${arr || "?"}`;
}

export function matchesZoneQuery(zone: DriverZone, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [
    zone.zone_name,
    zone.driver_name,
    zone.pitstop?.name,
    zone.departure_hub?.name,
    zone.arrival_hub?.name,
    zone.pricing_region_name,
  ].some((text) => text?.toLowerCase().includes(q));
}

/** The zone's transport mode as a tinted icon tile. */
export function ZoneModeIcon({ mode, size = "md" }: { mode: NormalizedTransportMode; size?: "md" | "lg" }) {
  const meta = TRANSPORT_MODE_META[mode];
  const Icon = MODE_ICONS[mode];
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl",
        size === "lg" ? "h-11 w-11" : "h-9 w-9"
      )}
      style={{ color: meta.color, backgroundColor: `${meta.color}1f` }}
    >
      <Icon className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
    </span>
  );
}
