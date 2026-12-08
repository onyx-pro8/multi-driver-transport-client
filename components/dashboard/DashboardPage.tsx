"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  DollarSign,
  MapPin,
  MessageSquareReply,
  Navigation,
  PackageCheck,
  Plus,
  Shapes,
  ShoppingBag,
  ShoppingBasket,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react";
import { AuditList } from "@/components/admin/adminUi";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { getDashboardOverview, listDeliveries } from "@/lib/dashboardApi";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type { DashboardOverview, TrackedDelivery } from "@/types/dashboard";
import { ListingStrip, WelcomeBanner } from "./DashboardBanner";
import {
  DashStat,
  DeliveryMiniList,
  PackageList,
  Pipeline,
  RecentOrderList,
  SectionCard,
  Shortcuts,
  TaskList,
  type Shortcut,
} from "./overviewUi";

/** How often the figures refresh while the dashboard is open. */
const REFRESH_MS = 60_000;

const SHORTCUTS: Record<UserRole, Shortcut[]> = {
  sender: [
    { label: "Add a listing", hint: "Put a product up for sale", href: "/listings/new", icon: Plus },
    { label: "Track deliveries", hint: "See every package on the map", href: "/track", icon: Navigation },
    { label: "Find Pit-Stop", hint: "Storage near your pick-up point", href: "/find-pitstop", icon: MapPin },
  ],
  receiver: [
    { label: "My purchases", hint: "Orders, payments and ratings", href: "/purchases", icon: ShoppingBag },
    { label: "Track deliveries", hint: "See every package on the map", href: "/track", icon: Navigation },
  ],
  driver: [
    { label: "Delivery requests", hint: "Answer new legs", href: "/inbox", icon: MessageSquareReply },
    { label: "Driver zones", hint: "Where and when you drive", href: "/driver-zones", icon: Shapes },
    { label: "Find Pit-Stop", hint: "Storage for hand-overs", href: "/find-pitstop", icon: MapPin },
  ],
  pitstop: [
    { label: "Packages", hint: "Check in and release", href: "/pitstop/packages", icon: PackageCheck },
    { label: "Add storage", hint: "A new box for drivers to use", href: "/pitstop/new", icon: Plus },
    { label: "My storage", hint: "Boxes, rates and opening times", href: "/pitstop", icon: Warehouse },
  ],
  admin: [
    { label: "Pit-Stop storage", hint: "Approve and manage boxes", href: "/admin/pitstops", icon: Warehouse },
    { label: "Set prices", hint: "Quote requests from drivers", href: "/quote-requests", icon: DollarSign },
    { label: "Listings", hint: "Every product for sale", href: "/admin/listings", icon: ShoppingBasket },
    { label: "System settings", hint: "Fees, rates and time slots", href: "/admin/settings", icon: SlidersHorizontal },
  ],
};

const MOVING_EMPTY: Record<UserRole, string> = {
  sender: "Nothing on the road. Orders show here once their drivers are confirmed.",
  receiver: "Nothing on the way to you right now.",
  driver: "No legs to drive right now. New requests appear in Response.",
  pitstop: "",
  admin: "Nothing is on the road right now.",
};

/** One dashboard per role: headline figures, what needs the person now and their latest work. */
export function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.full_name.split(/\s+/)[0] ?? "";
  return (
    <DashboardShell title="Dashboard" subtitle={user ? `${timeOfDayGreeting()}, ${firstName}` : undefined}>
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        {user ? (
          <>
            <WelcomeBanner role={user.role} />
            <Overview role={user.role} />
          </>
        ) : (
          <DashboardLoading />
        )}
      </div>
    </DashboardShell>
  );
}

function Overview({ role }: { role: UserRole }) {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [moving, setMoving] = useState<TrackedDelivery[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [overview, deliveries] = await Promise.allSettled([
      getDashboardOverview(),
      role === "pitstop" ? Promise.resolve(null) : listDeliveries(),
    ]);
    if (overview.status === "fulfilled") {
      setData(overview.value);
      setError("");
    } else {
      setError(overview.reason instanceof Error ? overview.reason.message : "Could not load the dashboard");
    }
    if (deliveries.status === "fulfilled") {
      setMoving((deliveries.value?.items ?? []).filter((d) => d.stage !== "delivered").slice(0, 4));
    } else {
      setMoving([]);
    }
  }, [role]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  if (!data) return error ? <DashboardError message={error} onRetry={() => void load()} /> : <DashboardLoading />;

  const noBoxes = role === "pitstop" && data.tiles.some((t) => t.key === "boxes" && t.hint === "Add your first box");

  return (
    <>
      <section
        className={cn(
          "grid gap-4",
          data.tiles.length >= 5 ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-5" : "grid-cols-2 md:grid-cols-4"
        )}
      >
        {data.tiles.map((tile) => (
          <DashStat key={tile.key} tile={tile} />
        ))}
      </section>

      {noBoxes ? (
        <Card className="bg-leaf-banner">
          <div className="flex flex-wrap items-center gap-4 p-6">
            <div className="mr-auto">
              <p className="text-lg font-semibold">Add your first storage box</p>
              <p className="text-sm text-muted-foreground">
                Set size, temperature, opening times and hourly cost. Approved boxes appear on Find Pit-Stop.
              </p>
            </div>
            <Link
              href="/pitstop/new"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Add storage <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Card>
      ) : null}

      {role === "sender" ? (
        <SectionCard title="Your listings" action={{ label: "All listings", href: "/listings" }}>
          <ListingStrip />
        </SectionCard>
      ) : null}

      {/* Side by side from xl; below that what needs the person comes first and the lists get the full width. */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {role === "admin" ? (
            <SectionCard title="Order pipeline" action={{ label: "All orders", href: "/admin/orders" }}>
              <Pipeline steps={data.pipeline} />
            </SectionCard>
          ) : null}

          {role === "pitstop" ? (
            <SectionCard title="Packages" action={{ label: "All packages", href: "/pitstop/packages" }}>
              <PackageList items={data.packages} />
            </SectionCard>
          ) : (
            <SectionCard
              title={role === "driver" ? "Your deliveries" : "On the way"}
              action={{ label: "Track deliveries", href: "/track" }}
            >
              <DeliveryMiniList items={moving} emptyText={MOVING_EMPTY[role]} />
            </SectionCard>
          )}

          {role === "sender" || role === "receiver" ? (
            <SectionCard
              title={role === "sender" ? "Recent orders" : "Recent purchases"}
              action={{ label: "View all", href: role === "sender" ? "/orders" : "/purchases" }}
            >
              <RecentOrderList rows={data.recent} whoLabel={role === "sender" ? "Buyer" : "Seller"} />
            </SectionCard>
          ) : null}

          {role === "admin" ? (
            <SectionCard title="Recent admin changes">
              <AuditList entries={data.changes} />
            </SectionCard>
          ) : null}
        </div>

        <div className="order-first grid min-w-0 grid-cols-1 content-start gap-6 md:grid-cols-2 xl:order-none xl:grid-cols-1">
          <SectionCard title="Needs your attention">
            <TaskList tasks={data.tasks} />
          </SectionCard>
          <SectionCard title="Shortcuts">
            <Shortcuts items={SHORTCUTS[role]} />
          </SectionCard>
        </div>
      </section>
    </>
  );
}

function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading the dashboard">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[120px] animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="h-72 animate-pulse rounded-2xl bg-muted xl:col-span-2" />
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

function DashboardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="mr-auto min-w-0">
          <p className="font-semibold">Couldn&apos;t load your dashboard</p>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </Card>
  );
}

function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
