"use client";

import { useEffect, useMemo, useState } from "react";
import { cellToLatLng } from "h3-js";
import { Snowflake, Sparkles, Warehouse } from "lucide-react";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getMdtmsSettings, searchStorages } from "@/lib/mdtmsApi";
import { TIME_SLOTS, money, slotLabel } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { DriverZone, LatLngPoint } from "@/types";
import type { MdtmsSettings, PitStopStorage, TimeSlot } from "@/types/mdtms";

export type PitStopMode = "auto" | "choose" | "none";

export interface ZoneDraftValue {
  time_slots: TimeSlot[];
  cooler_available: boolean;
  max_length_in: string;
  max_width_in: string;
  max_depth_in: string;
  max_weight_lbs: string;
  minimum_fee: string;
  pitstop_mode: PitStopMode;
  pitstop_storage_id: number | null;
}

function text(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

export function draftFromZone(zone: DriverZone | null): ZoneDraftValue {
  return {
    time_slots: zone?.time_slots?.length ? zone.time_slots : ["anytime"],
    cooler_available: zone?.cooler_available ?? false,
    max_length_in: text(zone?.max_length_in),
    max_width_in: text(zone?.max_width_in),
    max_depth_in: text(zone?.max_depth_in),
    max_weight_lbs: text(zone?.max_weight_lbs),
    minimum_fee: text(zone?.minimum_fee),
    pitstop_mode: !zone || zone.pitstop_auto ? "auto" : zone.pitstop_storage_id ? "choose" : "none",
    pitstop_storage_id: zone?.pitstop_storage_id ?? null,
  };
}

function positive(value: string, label: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${label} must be more than 0.`);
  return n;
}

/** The zone request fields for these settings. Throws with a message on bad input. */
export function draftToPayload(value: ZoneDraftValue, isHubRoute: boolean) {
  const fee = value.minimum_fee.trim() === "" ? null : Number(value.minimum_fee);
  if (fee != null && (!Number.isFinite(fee) || fee < 0)) throw new Error("Minimum fee must be 0 or more.");
  if (value.time_slots.length === 0) throw new Error("Choose at least one time slot.");
  if (value.pitstop_mode === "choose" && !value.pitstop_storage_id && !isHubRoute) {
    throw new Error("Choose a Pit-Stop, or let the system pick one.");
  }
  const pitstop = isHubRoute || value.pitstop_mode === "auto"
    ? { pitstop_auto: true }
    : value.pitstop_mode === "none"
      ? { pitstop_auto: false, pitstop_storage_id: null }
      : { pitstop_storage_id: value.pitstop_storage_id };
  return {
    time_slots: value.time_slots,
    cooler_available: value.cooler_available,
    max_length_in: positive(value.max_length_in, "Maximum length"),
    max_width_in: positive(value.max_width_in, "Maximum width"),
    max_depth_in: positive(value.max_depth_in, "Maximum depth"),
    max_weight_lbs: positive(value.max_weight_lbs, "Maximum weight"),
    minimum_fee: fee,
    ...pitstop,
  };
}

function zoneCentre(boundary: LatLngPoint[], cells: string[]): { lat: number; lng: number } | null {
  if (boundary.length >= 3) {
    return {
      lat: boundary.reduce((sum, p) => sum + p.lat, 0) / boundary.length,
      lng: boundary.reduce((sum, p) => sum + p.lng, 0) / boundary.length,
    };
  }
  if (cells.length === 0) return null;
  const sample = cells.slice(0, 200);
  let lat = 0;
  let lng = 0;
  for (const cell of sample) {
    try {
      const [cLat, cLng] = cellToLatLng(cell);
      lat += cLat;
      lng += cLng;
    } catch {
      /* skip bad cell */
    }
  }
  return { lat: lat / sample.length, lng: lng / sample.length };
}

interface Props {
  value: ZoneDraftValue;
  onChange: (value: ZoneDraftValue) => void;
  boundary: LatLngPoint[];
  cells: string[];
  isHubRoute: boolean;
  /** The zone being edited: shows the Pit-Stop the system picked. */
  zone: DriverZone | null;
  currency: string;
}

/** Draft "Define transport zone" settings: slots, cooler, package limits, minimum fee and Pit-Stop. */
export function ZoneDraftSettings({ value, onChange, boundary, cells, isHubRoute, zone, currency }: Props) {
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const [nearby, setNearby] = useState<PitStopStorage[] | null>(null);
  const centre = useMemo(() => zoneCentre(boundary, cells), [boundary, cells]);
  const centreKey = centre ? `${centre.lat.toFixed(3)},${centre.lng.toFixed(3)}` : "";

  useEffect(() => {
    getMdtmsSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  useEffect(() => {
    if (isHubRoute || !centre) {
      setNearby(null);
      return;
    }
    let active = true;
    searchStorages({ lat: centre.lat, lng: centre.lng, radius_km: 25, limit: 30 })
      .then((data) => {
        if (active) setNearby(data.items);
      })
      .catch(() => {
        if (active) setNearby([]);
      });
    return () => {
      active = false;
    };
    // centreKey captures the centre without re-running on every new array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centreKey, isHubRoute]);

  function set<K extends keyof ZoneDraftValue>(key: K, next: ZoneDraftValue[K]) {
    onChange({ ...value, [key]: next });
  }

  function toggleSlot(slot: TimeSlot) {
    if (slot === "anytime") return set("time_slots", ["anytime"]);
    const without = value.time_slots.filter((s) => s !== "anytime" && s !== slot);
    set("time_slots", value.time_slots.includes(slot) ? without : [...without, slot]);
  }

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4">
      <div>
        <p className="text-sm font-semibold">Delivery settings</p>
        <p className="text-xs text-muted-foreground">
          Routes only use this zone for packages that fit these limits.
        </p>
      </div>

      <div className="space-y-2">
        <Label>Available time slots</Label>
        <div className="flex flex-wrap gap-2">
          {TIME_SLOTS.map((slot) => (
            <ChoiceChip key={slot} active={value.time_slots.includes(slot)} onClick={() => toggleSlot(slot)}>
              {slotLabel(slot, settings)}
            </ChoiceChip>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
        <span className="flex items-center gap-2 text-sm">
          <Snowflake className="h-4 w-4 text-info" />
          Storage cooler available
          <span className="text-xs text-muted-foreground">(can carry chilled and frozen goods)</span>
        </span>
        <Switch
          checked={value.cooler_available}
          onCheckedChange={(checked) => set("cooler_available", checked)}
          aria-label="Storage cooler available"
        />
      </label>

      <div className="space-y-2">
        <Label>Maximum package (inches and pounds, empty = no limit)</Label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["max_length_in", "Length"],
              ["max_width_in", "Width"],
              ["max_depth_in", "Depth"],
              ["max_weight_lbs", "Weight (lb)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="space-y-1">
              <span className="text-[11px] text-muted-foreground">{label}</span>
              <Input
                type="number"
                min={0}
                step={0.5}
                value={value[key]}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      </div>

      <label className="block max-w-[240px] space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Minimum fee per zone ({currency})</span>
        <Input
          type="number"
          min={0}
          step={0.5}
          value={value.minimum_fee}
          onChange={(e) => set("minimum_fee", e.target.value)}
          placeholder="No minimum"
        />
      </label>

      {isHubRoute ? (
        <p className="text-xs text-muted-foreground">
          Air and sea routes hand over at their terminals, so they don&apos;t use a Pit-Stop.
        </p>
      ) : (
        <div className="space-y-3">
          <Label>Pit-Stop Storage &amp; Transfer-point</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["auto", "Let the system pick", Sparkles],
                ["choose", "Choose a Pit-Stop", Warehouse],
                ["none", "No Pit-Stop", null],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => set("pitstop_mode", mode)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                  value.pitstop_mode === mode
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border bg-card hover:bg-muted",
                )}
              >
                {Icon ? <Icon className="h-4 w-4" /> : null}
                {label}
              </button>
            ))}
          </div>
          {value.pitstop_mode === "auto" ? (
            <p className="text-xs text-muted-foreground">
              {zone?.pitstop_auto && zone.pitstop
                ? `Currently ${zone.pitstop.name} (${zone.pitstop.company_name}). `
                : ""}
              The nearest approved storage in your zone is used{value.cooler_available ? ", a chilled one when possible" : ""}.
            </p>
          ) : null}
          {value.pitstop_mode === "none" ? (
            <p className="text-xs text-muted-foreground">
              Packages are handed straight to the next driver at the transfer point.
            </p>
          ) : null}
          {value.pitstop_mode === "choose" ? (
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {!centre ? (
                <p className="text-xs text-muted-foreground">Draw the zone first to see nearby Pit-Stops.</p>
              ) : nearby === null ? (
                <div className="h-16 rounded-xl bg-muted animate-pulse" />
              ) : nearby.length === 0 ? (
                <p className="text-xs text-muted-foreground">No approved Pit-Stop within 25 km of this zone.</p>
              ) : (
                nearby.map((storage) => (
                  <button
                    key={storage.id}
                    type="button"
                    onClick={() => set("pitstop_storage_id", storage.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm",
                      value.pitstop_storage_id === storage.id
                        ? "border-primary bg-accent"
                        : "border-border bg-card hover:border-primary/40",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{storage.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {storage.company_name} · {storage.distance_km?.toFixed(1)} km
                      </span>
                    </span>
                    <TemperatureBadge temperature={storage.temperature} />
                    <span className="text-xs font-semibold">{money(storage.effective_rate_per_hour, "/h")}</span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
