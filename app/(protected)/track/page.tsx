"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search, Truck } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { DeliveryBar, DeliveryCard, MapLegend, STAGES, deliveryHref } from "@/components/track/deliveryUi";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { listDeliveries } from "@/lib/dashboardApi";
import { cn } from "@/lib/utils";
import type { DeliveryList, DeliveryStage } from "@/types/dashboard";

const DeliveryMap = dynamic(() => import("@/components/track/DeliveryMap").then((m) => m.DeliveryMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
});

/** How often the list refreshes while the page is open. */
const REFRESH_MS = 60_000;

type Filter = "all" | DeliveryStage;

export default function TrackPage() {
  return (
    <RoleGuard allow={["sender", "receiver", "driver", "admin"]}>
      <DashboardShell title="Track deliveries" subtitle="Where each package is now">
        <TrackDeliveries />
      </DashboardShell>
    </RoleGuard>
  );
}

function initialOrder(): number | null {
  if (typeof window === "undefined") return null;
  const id = Number(new URLSearchParams(window.location.search).get("order"));
  return Number.isInteger(id) && id > 0 ? id : null;
}

function TrackDeliveries() {
  const { user } = useAuth();
  const [data, setData] = useState<DeliveryList | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(initialOrder);
  const [loading, setLoading] = useState(false);
  const mapRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await listDeliveries(query || undefined);
      setData(next);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load deliveries");
    } finally {
      setLoading(false);
    }
  }, [query]);

  // Search as the person types, after a short pause.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const items = useMemo(
    () => (data?.items ?? []).filter((d) => filter === "all" || d.stage === filter),
    [data, filter]
  );
  // Keep the chosen delivery; otherwise show the first one in the list.
  const selected = items.find((d) => d.order_id === selectedId) ?? items[0] ?? null;

  function choose(id: number) {
    setSelectedId(id);
    window.history.replaceState(null, "", `/track?order=${id}`);
    // Below 1280px the map sits under the list: bring it into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const total = data ? data.counts.on_the_way + data.counts.scheduled + data.counts.delivered : 0;
  const nothingYet = data !== null && total === 0 && !query;

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[400px_minmax(0,1fr)]">
      <Card className="flex max-h-[560px] flex-col overflow-hidden xl:max-h-[calc(100vh-140px)]">
        <div className="space-y-4 border-b border-border p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Deliveries</h2>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Item, name, address or order #"
              className="pl-9"
              aria-label="Search deliveries"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ChoiceChip active={filter === "all"} onClick={() => setFilter("all")} className="gap-1 px-2.5 text-[13px]">
              All {data ? <span className="text-xs opacity-70">{total}</span> : null}
            </ChoiceChip>
            {STAGES.map((s) => (
              <ChoiceChip key={s.stage} active={filter === s.stage} onClick={() => setFilter(s.stage)} className="gap-1 px-2.5 text-[13px]">
                {s.label} {data ? <span className="text-xs opacity-70">{data.counts[s.stage]}</span> : null}
              </ChoiceChip>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {data === null && !error
            ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />)
            : null}
          {data && items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
              <Truck className="h-8 w-8 text-muted-foreground/60" />
              {nothingYet
                ? "Nothing to track yet. Orders show here once their drivers are confirmed."
                : query
                  ? "No delivery matches your search."
                  : "No deliveries in this group."}
            </div>
          ) : null}
          {items.map((d) => (
            <DeliveryCard key={d.order_id} delivery={d} active={d.order_id === selected?.order_id} onSelect={() => choose(d.order_id)} />
          ))}
          {data && data.counts.delivered > 0 && filter !== "on_the_way" && filter !== "scheduled" ? (
            <p className="px-1 pt-1 text-center text-xs text-muted-foreground">Deliveries from the last 30 days.</p>
          ) : null}
        </div>
      </Card>

      <div ref={mapRef} className="min-w-0 scroll-mt-24 space-y-4">
        <Card className="overflow-hidden p-0">
          <div className="relative h-[380px] xl:h-[calc(100vh-470px)] xl:min-h-[340px]">
            <DeliveryMap delivery={selected} />
            {data && !selected ? (
              <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-background/40">
                <p className="rounded-full bg-card px-4 py-2 text-sm text-muted-foreground shadow-card">
                  Choose a delivery to see its route
                </p>
              </div>
            ) : null}
          </div>
          <div className="border-t border-border px-5 py-3">
            <MapLegend />
          </div>
        </Card>
        {selected ? (
          <Card className="p-0">
            <DeliveryBar delivery={selected} href={deliveryHref(user?.role, selected.order_id)} />
          </Card>
        ) : nothingYet ? (
          <Card className="p-5 text-sm text-muted-foreground">
            Each order shows its route here: who carries every leg, where the Pit-Stops are, and how far the package has come.{" "}
            {user?.role === "driver" ? (
              <Link href="/inbox" className="font-medium text-primary hover:underline">
                See delivery requests
              </Link>
            ) : (
              <Link href={user?.role === "receiver" ? "/purchases" : user?.role === "admin" ? "/admin/orders" : "/orders"} className="font-medium text-primary hover:underline">
                See orders
              </Link>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
