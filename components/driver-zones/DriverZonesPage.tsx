"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Map as MapIcon } from "lucide-react";
import { AddDriverZoneForm } from "@/components/driver-zones/AddDriverZoneForm";
import { DriverZoneList } from "@/components/driver-zones/DriverZoneList";
import { ZoneFacts, ZoneHeader } from "@/components/driver-zones/ZoneDetails";
import { matchesZoneQuery, zoneMode, type ModeFilter } from "@/components/driver-zones/zoneUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/hooks/useAuth";
import { MAP_EMPTY_CELLS } from "@/lib/mapConstants";
import { deleteDriverZone, listDriverZones, updateDriverZone } from "@/lib/api";
import { showToast } from "@/lib/toast";
import type { DriverZone } from "@/types";

import { H3MapView } from "@/components/map/H3MapViewDynamic";

/** The zone form is open for a new zone (zone null) or to edit one. */
type FormState = { zone: DriverZone | null } | null;

export function DriverZonesPage() {
  const { user } = useAuth();
  const [zones, setZones] = useState<DriverZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(null);
  const [deleting, setDeleting] = useState<DriverZone | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [togglingZoneId, setTogglingZoneId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [now, setNow] = useState(() => new Date());
  const panelRef = useRef<HTMLDivElement | null>(null);

  const refreshZones = useCallback(async () => {
    try {
      setZones(await listDriverZones());
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load zones", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshZones();
  }, [refreshZones]);

  // "Open now" follows the clock.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Notification links open /driver-zones?zone=ID: show that zone and open it for editing.
  const [linkedZoneId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const id = Number(new URLSearchParams(window.location.search).get("zone"));
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  const [linkHandled, setLinkHandled] = useState(false);
  useEffect(() => {
    if (linkHandled || linkedZoneId == null || zones.length === 0) return;
    setLinkHandled(true);
    const zone = zones.find((z) => z.id === linkedZoneId);
    if (!zone) return;
    setSelectedId(zone.id);
    setForm({ zone });
  }, [linkHandled, linkedZoneId, zones]);

  const visible = useMemo(
    () =>
      zones.filter(
        (z) => (modeFilter === "all" || zoneMode(z) === modeFilter) && matchesZoneQuery(z, query)
      ),
    [zones, modeFilter, query]
  );
  const selected = useMemo(() => visible.find((z) => z.id === selectedId) ?? null, [visible, selectedId]);

  /** From the list: pick a zone, or pick it again to show every zone. */
  const toggleFromList = useCallback((zone: DriverZone) => {
    setSelectedId((current) => (current === zone.id ? null : zone.id));
    // Below 1280px the map sits under the list: bring it into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);
  const selectFromMap = useCallback((zone: DriverZone) => setSelectedId(zone.id), []);
  const closeForm = useCallback(() => setForm(null), []);

  function handleSaved(saved: DriverZone) {
    setForm(null);
    // Keep the saved zone in view even if the search or filter would hide it.
    if (!matchesZoneQuery(saved, query) || (modeFilter !== "all" && zoneMode(saved) !== modeFilter)) {
      setQuery("");
      setModeFilter("all");
    }
    setSelectedId(saved.id);
    refreshZones();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteDriverZone(deleting.id);
      if (selectedId === deleting.id) setSelectedId(null);
      setDeleting(null);
      await refreshZones();
      showToast("Zone deleted.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleToggleAvailable(zone: DriverZone, available: boolean) {
    setTogglingZoneId(zone.id);
    try {
      const updated = await updateDriverZone(zone.id, { available });
      setZones((prev) => prev.map((z) => (z.id === zone.id ? updated : z)));
      showToast(available ? "Zone is taking orders again." : "Zone is turned off.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setTogglingZoneId(null);
    }
  }

  const canManageZones = user?.role === "driver" || user?.role === "admin";
  const resolution = selected?.resolution ?? visible[0]?.resolution ?? 9;

  return (
    <div className="px-4 pb-8 sm:px-6">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start">
        <DriverZoneList
          zones={zones}
          visible={visible}
          loading={loading}
          now={now}
          selectedId={selected?.id ?? null}
          onSelect={toggleFromList}
          query={query}
          onQueryChange={setQuery}
          modeFilter={modeFilter}
          onModeFilterChange={setModeFilter}
          onAdd={canManageZones ? () => setForm({ zone: null }) : undefined}
        />

        <div ref={panelRef} className="scroll-mt-4 xl:sticky xl:top-0">
          <Card className="overflow-hidden">
            <div className="border-b border-border px-5 py-4">
              {selected ? (
                <ZoneHeader
                  zone={selected}
                  now={now}
                  onEdit={canManageZones ? () => setForm({ zone: selected }) : undefined}
                  onDelete={canManageZones ? () => setDeleting(selected) : undefined}
                  onToggleAvailable={
                    canManageZones ? (available) => handleToggleAvailable(selected, available) : undefined
                  }
                  toggling={togglingZoneId === selected.id}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <MapIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold tracking-tight">
                      {modeFilter === "all" && !query.trim() ? "All zones" : "Matching zones"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Pick a zone in the list or on the map to see its rates, hours and Pit-Stop.
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="h-[clamp(320px,calc(100vh-31rem),540px)]">
              <H3MapView
                height="100%"
                className="rounded-none"
                resolution={resolution}
                selectedCells={MAP_EMPTY_CELLS}
                savedZones={visible}
                focusZone={selected}
                onZoneClick={selectFromMap}
                interactive
              />
            </div>
            {selected ? (
              <div className="border-t border-border px-5 py-4">
                <ZoneFacts zone={selected} />
              </div>
            ) : null}
          </Card>
        </div>
      </div>

      {form ? (
        <AddDriverZoneForm
          key={form.zone?.id ?? "new"}
          zones={zones}
          conversion={null}
          editingZone={form.zone}
          defaultDriverName={user?.role === "driver" ? user.full_name ?? "" : ""}
          onSaved={handleSaved}
          onCancelEdit={closeForm}
          onMessage={showToast}
        />
      ) : null}

      <Modal
        open={deleting != null}
        onClose={() => setDeleting(null)}
        busy={deleteBusy}
        labelledBy="delete-zone-title"
        className="max-w-md"
      >
        <div className="space-y-2 px-5 py-5">
          <h2 id="delete-zone-title" className="text-base font-semibold">
            Delete {deleting?.zone_name}?
          </h2>
          <p className="text-sm text-muted-foreground">
            This removes the zone and its hexagons from your zones. It can&apos;t be undone.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <Button variant="outline" disabled={deleteBusy} onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={deleteBusy} onClick={confirmDelete}>
            {deleteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Delete zone
          </Button>
        </div>
      </Modal>
    </div>
  );
}
