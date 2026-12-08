"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Heart, MapPin, Phone, Plane, Shapes, Ship, Truck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderFact } from "@/components/orders/OrderJourneySteps";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import {
  followDriver,
  listDrivers,
  listDriverZones,
  setTransporterZonesAvailability,
  unfollowDriver,
} from "@/lib/api";
import {
  formatDistanceKm,
  groupZonesByOwner,
  nearestZoneDistanceKm,
} from "@/lib/geo";
import { cn } from "@/lib/utils";
import type { DriverSummary, DriverZone, LatLngPoint } from "@/types";

/** "Dan Storage" -> "DS". */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function ModeBadge({ mode }: { mode: string }) {
  const Icon = mode === "air" ? Plane : mode === "sea" ? Ship : Truck;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium capitalize text-primary">
      <Icon className="h-3 w-3" /> {mode}
    </span>
  );
}

type CenterSource = "profile" | "custom";

interface DriverWithDistance extends DriverSummary {
  /** Minimum great-circle km from `center` to any of the driver's zones. */
  distance_km: number | null;
}

export function DriversPage() {
  const { user } = useAuth();
  const profileCenter: LatLngPoint | null = useMemo(() => {
    if (user?.lat != null && user?.lng != null) {
      return { lat: user.lat, lng: user.lng };
    }
    return null;
  }, [user?.lat, user?.lng]);

  const [drivers, setDrivers] = useState<DriverSummary[]>([]);
  const [zones, setZones] = useState<DriverZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<number | null>(null);
  const [availabilityPending, setAvailabilityPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Radius filter state
  const [radiusEnabled, setRadiusEnabled] = useState<boolean>(true);
  const [radiusKm, setRadiusKm] = useState<number>(50);
  const [centerSource, setCenterSource] = useState<CenterSource>("profile");
  const [customAddress, setCustomAddress] = useState("");
  const [customCenter, setCustomCenter] = useState<LatLngPoint | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [driverList, zoneList] = await Promise.all([listDrivers(), listDriverZones()]);
      setDrivers(driverList);
      setZones(zoneList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load drivers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // If the profile center isn't available, transparently fall back to custom.
  useEffect(() => {
    if (centerSource === "profile" && !profileCenter) {
      setCenterSource("custom");
    }
  }, [centerSource, profileCenter]);

  const activeCenter: LatLngPoint | null =
    centerSource === "profile" ? profileCenter : customCenter;

  const canFilterByRadius = radiusEnabled && activeCenter != null;

  async function toggleFollow(driver: DriverSummary) {
    setPending(driver.id);
    try {
      const result = driver.followed
        ? await unfollowDriver(driver.id)
        : await followDriver(driver.id);
      setDrivers((prev) =>
        prev.map((d) =>
          d.id === driver.id
            ? { ...d, followed: result.followed, trustworthiness: result.trustworthiness }
            : d
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Follow failed");
    } finally {
      setPending(null);
    }
  }

  const isAdmin = user?.role === "admin";

  const zonesByOwner = useMemo(() => groupZonesByOwner(zones), [zones]);

  function driverAllAvailable(driverId: number): boolean {
    const driverZones = zonesByOwner.get(driverId) ?? [];
    return driverZones.length > 0 && driverZones.every((z) => z.available);
  }

  function driverHasZones(driverId: number): boolean {
    return (zonesByOwner.get(driverId)?.length ?? 0) > 0;
  }

  async function toggleTransporterAvailability(driver: DriverSummary) {
    const driverZones = zonesByOwner.get(driver.id) ?? [];
    if (driverZones.length === 0) return;
    const next = !driverAllAvailable(driver.id);
    setAvailabilityPending(driver.id);
    setError(null);
    try {
      await setTransporterZonesAvailability(driver.id, next);
      setZones((prev) =>
        prev.map((z) => (z.owner_user_id === driver.id ? { ...z, available: next } : z))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Availability update failed");
    } finally {
      setAvailabilityPending(null);
    }
  }

  // Compute per-driver distance once whenever zones / drivers / center change.
  const driversWithDistance: DriverWithDistance[] = useMemo(() => {
    const byOwner = zonesByOwner;
    return drivers.map((d) => ({
      ...d,
      distance_km: activeCenter ? nearestZoneDistanceKm(activeCenter, byOwner.get(d.id)) : null,
    }));
  }, [drivers, zonesByOwner, activeCenter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesQuery = (d: DriverSummary) =>
      !q ||
      d.full_name.toLowerCase().includes(q) ||
      d.company_name.toLowerCase().includes(q) ||
      d.phone.toLowerCase().includes(q);

    const list = driversWithDistance.filter((d) => {
      if (!matchesQuery(d)) return false;
      if (canFilterByRadius) {
        if (d.distance_km == null) return false;
        return d.distance_km <= radiusKm;
      }
      return true;
    });

    // Sort nearest first when a center is available, otherwise by trustworthiness.
    if (activeCenter) {
      list.sort((a, b) => {
        const ad = a.distance_km ?? Infinity;
        const bd = b.distance_km ?? Infinity;
        if (ad !== bd) return ad - bd;
        return b.trustworthiness - a.trustworthiness;
      });
    }
    return list;
  }, [driversWithDistance, query, canFilterByRadius, radiusKm, activeCenter]);

  const withDistanceCount = driversWithDistance.filter((d) => d.distance_km != null).length;

  return (
    <div className="px-6 pb-8 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Find drivers near a location
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Search center</Label>
              <div className="mt-1 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={centerSource === "profile" ? "primary" : "outline"}
                  onClick={() => setCenterSource("profile")}
                  disabled={!profileCenter}
                  title={
                    profileCenter
                      ? "Use the address on your profile"
                      : "Your profile has no coordinates — pick a custom address"
                  }
                >
                  My address
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={centerSource === "custom" ? "primary" : "outline"}
                  onClick={() => setCenterSource("custom")}
                >
                  Custom location
                </Button>
              </div>
              {centerSource === "custom" ? (
                <div className="mt-2 space-y-1">
                  <AddressSearchInput
                    value={customAddress}
                    onChange={(text) => {
                      setCustomAddress(text);
                      if (customCenter) setCustomCenter(null);
                    }}
                    onPick={(place) => {
                      setCustomAddress(place.label);
                      setCustomCenter({ lat: place.lat, lng: place.lng });
                    }}
                    placeholder="Search a shop, cafe, or address…"
                  />
                  {customCenter && (
                    <p className="text-xs text-muted-foreground font-mono">
                      {customCenter.lat.toFixed(5)}, {customCenter.lng.toFixed(5)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {profileCenter ? (
                    <>
                      Using your registered address ·{" "}
                      <span className="font-mono">
                        {profileCenter.lat.toFixed(5)}, {profileCenter.lng.toFixed(5)}
                      </span>
                    </>
                  ) : (
                    "Your profile has no coordinates yet."
                  )}
                </p>
              )}
            </div>

            <div>
              <Label>Radius (km)</Label>
              <div className="mt-1 flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={10000}
                  step={1}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="flex-1 accent-primary"
                  disabled={!radiusEnabled || !activeCenter}
                  aria-label="Radius in kilometers"
                />
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))}
                  className="w-24"
                  disabled={!radiusEnabled || !activeCenter}
                />
              </div>
              <label
                className={cn(
                  "mt-2 flex items-center gap-2 text-sm cursor-pointer",
                  !activeCenter && "opacity-60"
                )}
              >
                <Checkbox
                  checked={radiusEnabled && activeCenter != null}
                  onChange={(e) => setRadiusEnabled(e.target.checked)}
                  disabled={!activeCenter}
                />
                Only show drivers within {radiusKm} km
              </label>
              <p className="mt-2 text-xs text-muted-foreground">
                This is an optional display filter, not a system limit. Uncheck the box above
                to browse all drivers worldwide. For long-distance shipments (e.g. seller
                and buyer on different continents), search near the pickup address, the
                delivery address, or turn the filter off.
              </p>
            </div>
          </div>

          {activeCenter && (
            <p className="text-xs text-muted-foreground">
              {withDistanceCount} of {drivers.length} drivers have zones with known coordinates ·
              showing {filtered.length} {canFilterByRadius ? `within ${radiusKm} km` : "(no radius filter)"}.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-4 w-4" /> Drivers ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Search by name, company, or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
              {error}
            </div>
          )}
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {canFilterByRadius
                ? `No drivers within ${radiusKm} km. Try increasing the radius or turning the filter off.`
                : "No drivers match your search."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((d) => (
                <Card key={d.id}>
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                        {initials(d.full_name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{d.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {d.company_name || "Independent driver"}
                        </p>
                      </div>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300"
                        title="People who follow this driver"
                      >
                        <Heart className="h-3 w-3" /> {d.trustworthiness}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <OrderFact
                        icon={Shapes}
                        label="Zones"
                        value={
                          d.zone_count === 0 ? (
                            "No zones yet"
                          ) : (
                            <span className="flex flex-wrap items-center gap-1.5">
                              {d.zone_count} zone{d.zone_count === 1 ? "" : "s"}
                              {d.transport_modes.map((m) => (
                                <ModeBadge key={m} mode={m} />
                              ))}
                            </span>
                          )
                        }
                      />
                      <OrderFact
                        icon={Phone}
                        label="Phone"
                        value={
                          d.phone ? (
                            <a href={`tel:${d.phone}`} className="hover:underline">
                              {d.phone}
                            </a>
                          ) : (
                            "—"
                          )
                        }
                      />
                      {activeCenter ? (
                        <OrderFact
                          icon={MapPin}
                          label="Nearest zone"
                          value={
                            d.distance_km != null
                              ? `${formatDistanceKm(d.distance_km)} away`
                              : "No zone location yet"
                          }
                        />
                      ) : null}
                    </div>

                    {isAdmin && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2.5">
                        <span className="text-xs text-muted-foreground">All zones available</span>
                        <Switch
                          checked={driverAllAvailable(d.id)}
                          onCheckedChange={() => toggleTransporterAvailability(d)}
                          disabled={!driverHasZones(d.id) || availabilityPending === d.id}
                          aria-label={`Set all zones for ${d.full_name} available`}
                        />
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pending === d.id}
                      onClick={() => toggleFollow(d)}
                      className="mt-auto w-full"
                    >
                      <Heart className={cn("h-4 w-4", d.followed && "fill-current text-rose-500")} />
                      {d.followed ? "Following" : "Follow"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
