"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Map as MapIcon, Plane, Shapes, Ship, Truck, X } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/StatusPill";
import { useAuth } from "@/hooks/useAuth";
import { MAP_EMPTY_CELLS } from "@/lib/mapConstants";
import { listDriverZones } from "@/lib/api";
import { isHubMode, normalizeTransportMode, TRANSPORT_MODE_META } from "@/lib/transportMode";
import { cn } from "@/lib/utils";
import { filterScheduleActiveZones, formatZoneScheduleLabel } from "@/lib/zoneSchedule";
import type { DriverZone } from "@/types";

import { H3MapView } from "@/components/map/H3MapViewDynamic";

export function MapViewPage() {
  const { user } = useAuth();
  const [zones, setZones] = useState<DriverZone[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [scheduleTick, setScheduleTick] = useState(() => Date.now());
  const [focusId, setFocusId] = useState<number | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listDriverZones()
      .then(setZones)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load zones"));
  }, []);

  // Re-evaluate which zones are within their operation window every minute.
  useEffect(() => {
    const id = window.setInterval(() => setScheduleTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const now = useMemo(() => new Date(scheduleTick), [scheduleTick]);
  const activeZones = useMemo(() => filterScheduleActiveZones(zones, now), [zones, now]);
  const focusZone = useMemo(() => zones.find((z) => z.id === focusId) ?? null, [zones, focusId]);
  // A zone picked from the list is drawn even when it is closed right now.
  const mapZones = useMemo(
    () => (focusZone && !activeZones.some((a) => a.id === focusZone.id) ? [...activeZones, focusZone] : activeZones),
    [activeZones, focusZone]
  );

  /** Zoom the map to a zone from the list; picking it again shows every zone. */
  function choose(id: number) {
    setFocusId((current) => (current === id ? null : id));
    // Below 1280px the map sits above the list: bring it into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const resolution = activeZones[0]?.resolution ?? zones[0]?.resolution ?? 9;
  const total = zones.length;
  const activeCount = activeZones.length;
  const counts = { land: 0, air: 0, sea: 0 };
  activeZones.forEach((z) => {
    if (z.transport_mode in counts) counts[z.transport_mode as keyof typeof counts] += 1;
  });

  // Air/sea zones are routes (departure → arrival terminal), not areas.
  const routeZones = useMemo(
    () => activeZones.filter((z) => isHubMode(normalizeTransportMode(z.transport_mode))),
    [activeZones]
  );
  // Routes missing terminal coordinates (e.g. created before the hub model).
  const incompleteRoutes = useMemo(
    () => routeZones.filter((z) => !z.departure_hub || !z.arrival_hub),
    [routeZones]
  );

  const subtitle =
    user?.role === "driver"
      ? "Your zones — drivers see only what they own."
      : "All driver zones — land as coverage areas, air/sea as terminal-to-terminal routes.";

  return (
    <DashboardShell title="Map view" subtitle={subtitle}>
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatTile
            icon={<Shapes className="h-4 w-4" />}
            label="Zones"
            value={String(activeCount)}
            sub={`${activeCount} active now · ${total} total`}
          />
          <StatTile icon={<Truck className="h-4 w-4" />} label="Land" value={String(counts.land)} />
          <StatTile icon={<Plane className="h-4 w-4" />} label="Air" value={String(counts.air)} />
          <StatTile icon={<Ship className="h-4 w-4" />} label="Sea" value={String(counts.sea)} />
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-2">Legend</p>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-3 w-5 rounded bg-green-500/30 border border-green-500" />
                  Land coverage
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full border-2 border-white" style={{ background: "#22c55e" }} />
                  Departure terminal
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full border-2 border-white" style={{ background: "#f97316" }} />
                  Arrival terminal
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {incompleteRoutes.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              {incompleteRoutes.length} air/sea{" "}
              {incompleteRoutes.length === 1 ? "route is" : "routes are"} missing terminal
              locations. Edit{" "}
              {incompleteRoutes.length === 1 ? "it" : "them"} on the Driver Zones page to set
              departure and arrival {incompleteRoutes.length === 1 ? "terminals" : "terminals"}.
            </span>
          </div>
        )}

        {routeZones.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plane className="h-4 w-4 text-primary" />
                Air &amp; sea routes
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2.5 px-4 font-medium">Mode</th>
                      <th className="py-2.5 px-4 font-medium">Route</th>
                      <th className="py-2.5 px-4 font-medium">Operation dates</th>
                      <th className="py-2.5 px-4 font-medium">Departure</th>
                      <th className="py-2.5 px-4 font-medium">Arrival</th>
                      <th className="py-2.5 px-4 font-medium">Available</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routeZones.map((z) => {
                      const mode = normalizeTransportMode(z.transport_mode);
                      const meta = TRANSPORT_MODE_META[mode];
                      return (
                        <tr key={z.id} className="border-b border-border/70 last:border-0">
                          <td className="py-2.5 px-4">
                            <span className="inline-flex items-center gap-1.5">
                              {mode === "air" ? (
                                <Plane className="h-3.5 w-3.5" style={{ color: meta.color }} />
                              ) : (
                                <Ship className="h-3.5 w-3.5" style={{ color: meta.color }} />
                              )}
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-medium">{z.zone_name}</td>
                          <td className="py-2.5 px-4 text-muted-foreground">
                            {z.operation_start_date && z.operation_end_date
                              ? z.operation_start_date === z.operation_end_date
                                ? z.operation_start_date
                                : `${z.operation_start_date} → ${z.operation_end_date}`
                              : z.operation_date ?? "—"}
                          </td>
                          <td className="py-2.5 px-4">
                            {z.departure_hub ? (
                              <span>
                                <span className="text-green-600 font-medium">{z.departure_hub.name || "—"}</span>
                                {z.departure_time ? (
                                  <span className="text-muted-foreground"> · {z.departure_time}</span>
                                ) : null}
                              </span>
                            ) : (
                              <span className="text-amber-600">Not set</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            {z.arrival_hub ? (
                              <span>
                                <span className="text-orange-500 font-medium">{z.arrival_hub.name || "—"}</span>
                                {z.arrival_time ? (
                                  <span className="text-muted-foreground"> · {z.arrival_time}</span>
                                ) : null}
                              </span>
                            ) : (
                              <span className="text-amber-600">Not set</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusPill tone={z.available ? "success" : "neutral"} dot>
                              {z.available ? "Yes" : "No"}
                            </StatusPill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div ref={mapRef} className="min-w-0 scroll-mt-24">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2">
                  <MapIcon className="h-4 w-4 text-primary" />
                  {focusZone ? focusZone.zone_name : "Zones on the map"}
                </CardTitle>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {focusZone
                    ? `${focusZone.driver_name} · ${TRANSPORT_MODE_META[normalizeTransportMode(focusZone.transport_mode)].label}${
                        activeZones.some((a) => a.id === focusZone.id) ? "" : " · closed right now"
                      }`
                    : "Only zones open right now are shown. Pick a zone in the list to zoom to it."}
                </p>
              </div>
              {focusZone ? (
                <button
                  type="button"
                  onClick={() => setFocusId(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" /> Show all zones
                </button>
              ) : null}
            </CardHeader>
            <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
              {error && (
                <div className="mb-3 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                  {error}
                </div>
              )}
              {activeZones.length === 0 && !error && (
                <p className="mb-3 text-sm text-muted-foreground">
                  No zones are within their operation window right now. Expired or unscheduled zones are hidden from
                  this map.
                </p>
              )}
              <H3MapView
                height={560}
                resolution={resolution}
                selectedCells={MAP_EMPTY_CELLS}
                savedZones={mapZones}
                focusZone={focusZone}
                interactive
              />
            </CardContent>
          </Card>
          </div>

          <Card className="self-start">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shapes className="h-4 w-4 text-primary" />
                {user?.role === "driver" ? "Your zones" : "Zones"} ({zones.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
              {zones.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No zones yet.</p>
              ) : (
                <ul className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
                  {zones.map((z) => {
                    const mode = normalizeTransportMode(z.transport_mode);
                    const ModeIcon = mode === "air" ? Plane : mode === "sea" ? Ship : Truck;
                    const open = activeZones.some((a) => a.id === z.id);
                    const schedule = formatZoneScheduleLabel(z);
                    const focused = z.id === focusId;
                    return (
                      <li key={z.id}>
                        <button
                          type="button"
                          onClick={() => choose(z.id)}
                          aria-pressed={focused}
                          title={focused ? "Show every zone" : "Zoom the map to this zone"}
                          className={cn(
                            "w-full rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            focused ? "border-primary bg-primary/5 ring-1 ring-primary/40" : "border-border/70"
                          )}
                        >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{z.zone_name}</p>
                            <p className="truncate text-xs text-muted-foreground">{z.driver_name}</p>
                          </div>
                          <StatusPill tone={!z.available ? "neutral" : open ? "success" : "waiting"} dot>
                            {!z.available ? "Off" : open ? "Open now" : "Closed now"}
                          </StatusPill>
                        </div>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                            <ModeIcon className="h-3 w-3" />
                            {TRANSPORT_MODE_META[mode].label}
                          </span>
                          {mode === "land" ? <span>{z.h3_cells.length} cells</span> : null}
                          {schedule ? <span>{schedule}</span> : null}
                        </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}

function StatTile({
  icon,
  label,
  value,
  sub,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          {icon && (
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-semibold tracking-tight">{value}</p>
            {sub && <p className="text-[11px] text-muted-foreground truncate">{sub}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
