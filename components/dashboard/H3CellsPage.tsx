"use client";

import { cellToLatLng, isValidCell } from "h3-js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Boxes, Hexagon, Layers, Map as MapIcon, Search, Shapes, X, type LucideIcon } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { H3MapView } from "@/components/map/H3MapViewDynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listDriverZones } from "@/lib/api";
import { MAP_EMPTY_CELLS } from "@/lib/mapConstants";
import { cn } from "@/lib/utils";
import type { DriverZone } from "@/types";

interface CellRow {
  cell: string;
  zones: string[];
  resolution: number;
  lat: number | null;
  lng: number | null;
}

/** A cell's centre as "lat, lng", or its H3 index when it has none. */
function cellText(row: CellRow): string {
  return row.lat != null && row.lng != null ? `${row.lat.toFixed(5)}, ${row.lng.toFixed(5)}` : row.cell;
}

/** Every hex cell your zones cover: on a map, as a list, and how many zones share each one. */
export function H3CellsPage() {
  const [zones, setZones] = useState<DriverZone[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [focusCell, setFocusCell] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listDriverZones()
      .then(setZones)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, []);

  const cells = useMemo<CellRow[]>(() => {
    const map = new Map<string, CellRow>();
    for (const zone of zones) {
      for (const cell of zone.h3_cells) {
        const existing = map.get(cell);
        if (existing) {
          existing.zones.push(zone.zone_name);
        } else {
          // Each cell maps to a single geographic center point. We surface
          // that lat/lng instead of the raw H3 index because the index is
          // meaningless to end users.
          let lat: number | null = null;
          let lng: number | null = null;
          if (isValidCell(cell)) {
            [lat, lng] = cellToLatLng(cell);
          }
          map.set(cell, { cell, zones: [zone.zone_name], resolution: zone.resolution, lat, lng });
        }
      }
    }
    return Array.from(map.values());
  }, [zones]);

  const sharedCells = useMemo(() => cells.filter((c) => c.zones.length > 1).map((c) => c.cell), [cells]);
  const focused = useMemo(() => cells.find((c) => c.cell === focusCell) ?? null, [cells, focusCell]);

  /** Zoom the map to a cell from the list; picking it again shows every cell. */
  function choose(cell: string) {
    setFocusCell((current) => (current === cell ? null : cell));
    // Below 1280px the map sits above the list: bring it into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  const zonesWithCells = zones.filter((z) => z.h3_cells.length > 0);
  const resolutions = Array.from(new Set(zonesWithCells.map((z) => z.resolution))).sort((a, b) => a - b);
  const q = query.trim().toLowerCase();
  // Shared cells first: they are where hand-overs can happen.
  const shown = (q ? cells.filter((c) => c.zones.some((z) => z.toLowerCase().includes(q))) : cells)
    .slice()
    .sort((a, b) => b.zones.length - a.zones.length);

  return (
    <DashboardShell title="Cells" subtitle="Coverage cells across all zones">
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</div>
        )}

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile icon={Boxes} label="Cells" value={String(cells.length)} sub="Unique cells in your zones" />
          <StatTile
            icon={Shapes}
            label="Zones"
            value={String(zonesWithCells.length)}
            sub={`${zones.length} zone${zones.length === 1 ? "" : "s"} in all`}
          />
          <StatTile
            icon={Layers}
            label="Shared cells"
            value={String(sharedCells.length)}
            sub="In more than one zone"
          />
          <StatTile
            icon={Hexagon}
            label="Resolution"
            value={resolutions.length ? resolutions.join(", ") : "—"}
            sub="Higher means smaller cells"
          />
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div ref={mapRef} className="min-w-0 scroll-mt-24">
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-primary" />
                    {focused ? `Cell ${cellText(focused)}` : "Cells on the map"}
                  </CardTitle>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {focused
                      ? `${focused.zones.join(", ")} · res ${focused.resolution}${
                          focused.zones.length > 1 ? " · drivers can hand over here" : ""
                        }`
                      : "Each zone in its own colour. Cells that two zones share are shown in amber: that is where drivers can hand over. Pick a cell in the list to zoom to it."}
                  </p>
                </div>
                {focused ? (
                  <button
                    type="button"
                    onClick={() => setFocusCell(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <X className="h-3.5 w-3.5" /> Show all cells
                  </button>
                ) : null}
              </CardHeader>
              <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
                <H3MapView
                  height={520}
                  resolution={resolutions[0] ?? 8}
                  selectedCells={MAP_EMPTY_CELLS}
                  savedZones={zonesWithCells}
                  transferCells={sharedCells}
                  focusCell={focusCell}
                  interactive
                />
              </CardContent>
            </Card>
          </div>

          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Boxes className="h-4 w-4 text-primary" />
                All cells ({shown.length})
              </CardTitle>
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by zone name"
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 p-4 pt-3 sm:p-5 sm:pt-3">
              {cells.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No cells yet. Add a zone on Driver zones to fill this page.
                </p>
              ) : shown.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No cells in a zone with that name.</p>
              ) : (
                <ol className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                  {shown.map((row, i) => {
                    const shared = row.zones.length > 1;
                    const isFocused = row.cell === focusCell;
                    return (
                      <li key={row.cell}>
                        <button
                          type="button"
                          onClick={() => choose(row.cell)}
                          aria-pressed={isFocused}
                          title={isFocused ? "Show every cell" : "Zoom the map to this cell"}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            shared ? "border-amber-500/30 bg-amber-500/5" : "border-border/70",
                            isFocused && "border-primary ring-1 ring-primary/40"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                              shared
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-primary/10 text-primary"
                            )}
                          >
                            {i + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-mono text-xs">{cellText(row)}</span>
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              {row.zones.map((zone) => (
                                <span
                                  key={zone}
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                                    shared
                                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                      : "bg-primary/10 text-primary"
                                  )}
                                >
                                  {zone}
                                </span>
                              ))}
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">res {row.resolution}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}

function StatTile({ icon: Icon, label, value, sub }: { icon: LucideIcon; label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-semibold tracking-tight">{value}</p>
          <p className="truncate text-[11px] text-muted-foreground">{sub}</p>
        </div>
      </CardContent>
    </Card>
  );
}
