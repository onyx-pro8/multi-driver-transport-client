"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Clock, LocateFixed, MapPin, Snowflake, ThermometerSnowflake, Warehouse, Weight } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/StatusPill";
import { useAuth } from "@/hooks/useAuth";
import { searchStorages } from "@/lib/mdtmsApi";
import { dimensions, money, slotsSummary } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { PitStopStorage, Temperature } from "@/types/mdtms";

const PitStopMap = dynamic(() => import("@/components/map/PitStopMap").then((m) => m.PitStopMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[420px] rounded-2xl bg-muted animate-pulse" />,
});

const RADII = [5, 10, 25, 50, 100];

export default function FindPitStopPage() {
  return (
    <RoleGuard allow={["driver", "sender", "pitstop", "admin"]}>
      <DashboardShell title="Find Pit-Stop" subtitle="Approved storage near you">
        <FindPitStop />
      </DashboardShell>
    </RoleGuard>
  );
}

function FindPitStop() {
  const { user } = useAuth();
  const [address, setAddress] = useState("");
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(
    user?.lat != null && user?.lng != null ? { lat: user.lat, lng: user.lng } : null,
  );
  const [radius, setRadius] = useState<number | null>(25);
  const [temperature, setTemperature] = useState<Temperature | null>(null);
  const [openNow, setOpenNow] = useState(false);
  const [minWeight, setMinWeight] = useState("");
  const [items, setItems] = useState<PitStopStorage[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const weight = Number(minWeight) > 0 ? Number(minWeight) : undefined;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      searchStorages({
        lat: origin?.lat,
        lng: origin?.lng,
        radius_km: origin && radius ? radius : undefined,
        temperature: temperature ?? undefined,
        open_now: openNow,
        min_weight_lbs: weight,
      })
        .then((data) => {
          if (!active) return;
          setItems(data.items);
          setError("");
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Search failed");
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [origin, radius, temperature, openNow, weight]);

  const selected = useMemo(() => items?.find((s) => s.id === selectedId) ?? null, [items, selectedId]);

  function useMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAddress("My location");
      },
      () => setError("Location is blocked in this browser. Search an address instead."),
    );
  }

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <Card className="flex flex-col overflow-hidden lg:max-h-[calc(100vh-160px)]">
        <div className="space-y-4 border-b border-border p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Find Pit-Stop</h2>
            <button
              type="button"
              onClick={useMyLocation}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <LocateFixed className="h-3.5 w-3.5" /> Use my location
            </button>
          </div>
          <AddressSearchInput
            value={address}
            onChange={setAddress}
            onPick={(place) => {
              setAddress(place.label);
              setOrigin({ lat: place.lat, lng: place.lng });
            }}
            placeholder="Search near an address"
          />
          <div className="flex flex-wrap gap-2">
            <ChoiceChip active={temperature === null && !openNow} onClick={() => { setTemperature(null); setOpenNow(false); }}>
              All
            </ChoiceChip>
            <ChoiceChip active={temperature === "chilled"} onClick={() => setTemperature(temperature === "chilled" ? null : "chilled")}>
              <ThermometerSnowflake className="h-3.5 w-3.5" /> Chilled
            </ChoiceChip>
            <ChoiceChip active={temperature === "frozen"} onClick={() => setTemperature(temperature === "frozen" ? null : "frozen")}>
              <Snowflake className="h-3.5 w-3.5" /> Frozen
            </ChoiceChip>
            <ChoiceChip active={openNow} onClick={() => setOpenNow(!openNow)}>
              <Clock className="h-3.5 w-3.5" /> Open now
            </ChoiceChip>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Within</span>
              <Select
                value={radius ?? ""}
                onChange={(e) => setRadius(e.target.value ? Number(e.target.value) : null)}
                disabled={!origin}
              >
                {RADII.map((r) => (
                  <option key={r} value={r}>{r} km</option>
                ))}
                <option value="">Any distance</option>
              </Select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Holds at least (lb)</span>
              <Input
                type="number"
                min={0}
                placeholder="Any"
                value={minWeight}
                onChange={(e) => setMinWeight(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {items === null && !error ? (
            Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />)
          ) : null}
          {items && items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <Warehouse className="h-8 w-8 text-muted-foreground/60" />
              No approved Pit-Stop matches these filters.
            </div>
          ) : null}
          {items?.map((storage) => (
            <button
              key={storage.id}
              type="button"
              onClick={() => setSelectedId(storage.id)}
              className={cn(
                "w-full rounded-2xl border p-4 text-left transition-all",
                storage.id === selectedId
                  ? "border-primary bg-accent shadow-card"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{storage.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{storage.company_name}</p>
                </div>
                {storage.distance_km != null ? (
                  <span className="shrink-0 text-sm font-semibold">{storage.distance_km.toFixed(1)} km</span>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <TemperatureBadge temperature={storage.temperature} />
                {storage.open_now ? (
                  <StatusPill tone="success" dot>Open now</StatusPill>
                ) : (
                  <StatusPill tone="neutral">Closed now</StatusPill>
                )}
                <span className="ml-auto text-sm font-semibold text-primary">
                  {money(storage.effective_rate_per_hour, "/h")}
                </span>
              </div>
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="h-[420px] overflow-hidden p-0 lg:h-[calc(100vh-360px)] lg:min-h-[420px]">
          <PitStopMap
            storages={items ?? []}
            selectedId={selectedId}
            onSelect={setSelectedId}
            origin={origin}
            height="100%"
          />
        </Card>
        {selected ? (
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">{selected.name}</p>
                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" /> {selected.address}
                </p>
              </div>
              <TemperatureBadge temperature={selected.temperature} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <Fact label="Provider" value={selected.company_name || selected.owner_name} />
              <Fact label="Box size" value={dimensions(selected.length_in, selected.width_in, selected.depth_in)} />
              <Fact label="Holds up to" value={selected.max_weight_lbs ? `${selected.max_weight_lbs} lb` : "—"} icon={<Weight className="h-3.5 w-3.5" />} />
              <Fact label="Time slots" value={slotsSummary(selected.time_slots)} />
              <Fact label="Boxes" value={String(selected.quantity)} />
              <Fact label="Available" value={selected.available_until ? `${selected.available_from} → ${selected.available_until}` : `From ${selected.available_from}`} />
              <Fact label="Rate" value={money(selected.effective_rate_per_hour, " per hour")} />
              <Fact label="Distance" value={selected.distance_km != null ? `${selected.distance_km.toFixed(1)} km` : "—"} />
            </dl>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function Fact({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1 font-medium">{icon}{value}</dd>
    </div>
  );
}
