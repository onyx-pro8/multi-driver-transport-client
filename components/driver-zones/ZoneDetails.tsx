"use client";

import type { ReactNode } from "react";
import { Loader2, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/StatusPill";
import { Switch } from "@/components/ui/switch";
import { formatDistanceKm, haversineKm } from "@/lib/geo";
import { dimensions, slotsSummary } from "@/lib/mdtmsLabels";
import { TRANSPORT_MODE_META } from "@/lib/transportMode";
import { formatCurrency, formatDate } from "@/lib/utils";
import { formatPricingMode, zoneRateDisplay } from "@/lib/zonePricing";
import { formatZoneScheduleLabel } from "@/lib/zoneSchedule";
import type { DriverZone } from "@/types";
import { terminalsLabel, zoneMode, ZoneModeIcon, zoneStatus } from "./zoneUi";

/** "2026-12-08" → "Dec 8, 2026". */
function shortDate(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
}

/** The schedule as [days, hours, date range], or null when it isn't complete. */
function scheduleParts(zone: DriverZone): { days: string; hours: string; dates: string } | null {
  const label = formatZoneScheduleLabel(zone);
  if (!label) return null;
  const [datePart = "", days = "", hours = ""] = label.split(" · ");
  const dates = datePart
    .split(" → ")
    .map((d) => shortDate(d.trim()))
    .join(" – ");
  return { days: days.charAt(0).toUpperCase() + days.slice(1), hours, dates };
}

interface HeaderProps {
  zone: DriverZone;
  now: Date;
  onEdit?: () => void;
  onDelete?: () => void;
  onToggleAvailable?: (available: boolean) => void;
  toggling?: boolean;
  onClose: () => void;
}

/** Name, status and actions of the zone picked on the Driver zones page. */
export function ZoneHeader({ zone, now, onEdit, onDelete, onToggleAvailable, toggling, onClose }: HeaderProps) {
  const mode = zoneMode(zone);
  const status = zoneStatus(zone, now);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <ZoneModeIcon mode={mode} size="lg" />
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-tight">{zone.zone_name}</h2>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="truncate">
              {zone.driver_name} · {TRANSPORT_MODE_META[mode].label}
            </span>
            <StatusPill tone={status.tone} dot>
              {status.label}
            </StatusPill>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {onToggleAvailable ? (
          <label className="mr-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            {toggling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Taking orders
            <Switch
              checked={zone.available}
              disabled={toggling}
              onCheckedChange={onToggleAvailable}
              aria-label={`${zone.zone_name} is taking orders`}
            />
          </label>
        ) : null}
        {onEdit ? (
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
        ) : null}
        {onDelete ? (
          <Button variant="ghost" size="sm" onClick={onDelete} aria-label={`Delete ${zone.zone_name}`}>
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Show every zone" title="Show every zone">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 space-y-0.5 text-sm">{children}</dd>
    </div>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

/** Rates, hours, package limits and hand-over of one zone. */
export function ZoneFacts({ zone }: { zone: DriverZone }) {
  const mode = zoneMode(zone);
  const isRoute = mode !== "land";
  const schedule = scheduleParts(zone);
  const perHour = zoneRateDisplay(zone, "cost_per_hour");
  const size = dimensions(zone.max_length_in, zone.max_width_in, zone.max_depth_in);
  const routeKm =
    isRoute && zone.departure_hub && zone.arrival_hub
      ? haversineKm(
          { lat: zone.departure_hub.lat, lng: zone.departure_hub.lng },
          { lat: zone.arrival_hub.lat, lng: zone.arrival_hub.lng }
        )
      : null;

  return (
    <div className="space-y-4">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Fact label="Rates">
          {zone.pricing_mode === "manual" ? (
            <p>Quoted per order</p>
          ) : (
            <p>
              {zoneRateDisplay(zone, "base_fee")} base · {zoneRateDisplay(zone, "cost_per_km")}
            </p>
          )}
          {perHour !== "—" ? <p>{perHour} waiting</p> : null}
          <Muted>
            {formatPricingMode(zone.pricing_mode)} pricing
            {zone.pricing_region_name ? ` · ${zone.pricing_region_name}` : ""}
            {zone.minimum_fee != null ? ` · min ${formatCurrency(zone.minimum_fee, zone.currency)}` : ""}
          </Muted>
        </Fact>

        <Fact label="Hours">
          {schedule ? (
            <>
              <p>{schedule.days}</p>
              <p>{isRoute ? `Departs ${zone.departure_time ?? "—"} · arrives ${zone.arrival_time ?? "—"}` : schedule.hours}</p>
              <Muted>{schedule.dates}</Muted>
            </>
          ) : (
            <p className="text-warning">Not scheduled yet</p>
          )}
        </Fact>

        <Fact label="Packages">
          <p>{slotsSummary(zone.time_slots ?? ["anytime"])}</p>
          <p>
            {size === "—" ? "Any size" : size}
            {zone.max_weight_lbs ? ` · up to ${zone.max_weight_lbs} lb` : ""}
          </p>
          <Muted>{zone.cooler_available ? "Cooler for chilled and frozen goods" : "No cooler"}</Muted>
        </Fact>

        {isRoute ? (
          <Fact label="Route">
            <p className="break-words">{terminalsLabel(zone)}</p>
            <Muted>{routeKm != null ? `${formatDistanceKm(routeKm)} straight line` : "Terminals not set"}</Muted>
          </Fact>
        ) : (
          <Fact label="Pit-Stop">
            {zone.pitstop ? (
              <>
                <p className="truncate">{zone.pitstop.name}</p>
                <Muted>
                  {zone.pitstop.company_name}
                  {zone.pitstop_auto ? " · picked by the system" : ""}
                </Muted>
              </>
            ) : (
              <>
                <p>None</p>
                <Muted>
                  {zone.pitstop_auto ? "None nearby yet. " : ""}Hand-over at the transfer point
                </Muted>
              </>
            )}
          </Fact>
        )}
      </dl>
      <p className="text-[11px] text-muted-foreground">
        {mode === "land" ? `${zone.cell_count} hexagons at resolution ${zone.resolution} · ` : ""}
        {zone.trust_payment_forwarder ? "Trusts the payment forwarder · " : ""}
        Created {formatDate(zone.created_at)}
      </p>
    </div>
  );
}
