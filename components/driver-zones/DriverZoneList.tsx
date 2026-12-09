"use client";

import { Plus, Search, SearchX, Shapes, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/StatusPill";
import { TRANSPORT_MODE_META } from "@/lib/transportMode";
import { cn } from "@/lib/utils";
import type { DriverZone } from "@/types";
import {
  MODE_FILTERS,
  rateSummary,
  terminalsLabel,
  zoneMode,
  ZoneModeIcon,
  zoneStatus,
  type ModeFilter,
} from "./zoneUi";

interface Props {
  /** Every zone, for the counts. */
  zones: DriverZone[];
  /** The zones that match the search and the mode filter. */
  visible: DriverZone[];
  loading: boolean;
  now: Date;
  selectedId: number | null;
  onSelect: (zone: DriverZone) => void;
  query: string;
  onQueryChange: (query: string) => void;
  modeFilter: ModeFilter;
  onModeFilterChange: (mode: ModeFilter) => void;
  onAdd?: () => void;
}

export function DriverZoneList({
  zones,
  visible,
  loading,
  now,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  modeFilter,
  onModeFilterChange,
  onAdd,
}: Props) {
  const counts = { all: zones.length, land: 0, air: 0, sea: 0 };
  let openNow = 0;
  for (const zone of zones) {
    counts[zoneMode(zone)] += 1;
    if (zoneStatus(zone, now).label === "Open now") openNow += 1;
  }
  const filtering = query.trim() !== "" || modeFilter !== "all";

  return (
    <Card className="overflow-hidden">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight">Zones</h2>
            <p className="text-xs text-muted-foreground">
              {loading
                ? "Loading…"
                : `${zones.length} ${zones.length === 1 ? "zone" : "zones"} · ${openNow} open now`}
            </p>
          </div>
          {onAdd ? (
            <Button size="sm" onClick={onAdd}>
              <Plus className="h-4 w-4" />
              Add zone
            </Button>
          ) : null}
        </div>
        {zones.length > 0 ? (
          <>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Search zones, drivers, Pit-Stops"
                aria-label="Search zones"
                className="h-9 pl-9 pr-8"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onQueryChange("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by transport mode">
              {MODE_FILTERS.map(({ value, label }) => {
                const count = counts[value];
                if (value !== "all" && count === 0) return null;
                const active = modeFilter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onModeFilterChange(value)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {label} <span className={active ? "opacity-80" : "opacity-60"}>{count}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </div>

      <div className="p-3">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[62px] animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : zones.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Shapes className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-semibold">No zones yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add the area you drive in, or an air or sea route between two terminals.
              </p>
            </div>
            {onAdd ? (
              <Button size="sm" onClick={onAdd}>
                <Plus className="h-4 w-4" />
                Add your first zone
              </Button>
            ) : null}
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <SearchX className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No zones match{query.trim() ? ` "${query.trim()}"` : ""}.</p>
            {filtering ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onQueryChange("");
                  onModeFilterChange("all");
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-1.5">
            {visible.map((zone) => {
              const mode = zoneMode(zone);
              const status = zoneStatus(zone, now);
              const selected = zone.id === selectedId;
              const where = mode === "land" ? `${zone.cell_count} hexagons` : terminalsLabel(zone);
              return (
                <li key={zone.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(zone)}
                    aria-pressed={selected}
                    title={selected ? "Show every zone" : `Show ${zone.zone_name} on the map`}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary/40"
                        : "border-transparent hover:border-border hover:bg-muted/50"
                    )}
                  >
                    <ZoneModeIcon mode={mode} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{zone.zone_name}</span>
                        <StatusPill tone={status.tone} dot className="shrink-0">
                          {status.label}
                        </StatusPill>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {zone.driver_name} · {mode === "land" ? where : `${TRANSPORT_MODE_META[mode].label} · ${where}`}{" "}
                        · {rateSummary(zone)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
