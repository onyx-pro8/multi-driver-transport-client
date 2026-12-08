"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { RatingsCard } from "@/components/ratings/ratingUi";
import { useAuth } from "@/hooks/useAuth";
import { getMyRatings } from "@/lib/ratingApi";
import type { RatingsReceived } from "@/types/rating";

/**
 * Draft WP12: drivers and Pit-Stop providers see the stars and comments the
 * buyer and the seller gave them after each delivery.
 */
export default function MyRatingsPage() {
  return (
    <RoleGuard allow={["driver", "pitstop"]}>
      <DashboardShell title="My ratings" subtitle="From buyers and sellers">
        <MyRatings />
      </DashboardShell>
    </RoleGuard>
  );
}

function MyRatings() {
  const { user } = useAuth();
  const [data, setData] = useState<RatingsReceived | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyRatings()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your ratings"));
  }, []);

  const roles = user?.roles ?? [];
  const active = user?.role;
  // The active type first; the other one too when this account has it or was rated as it.
  const blocks = (["driver", "pitstop"] as const)
    .filter((type) => type === active || roles.includes(type) || (data?.[type].summary.count ?? 0) > 0)
    .sort((a, b) => (a === active ? -1 : b === active ? 1 : 0));

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <p className="max-w-3xl text-sm text-muted-foreground">
        After each delivery the buyer and the seller can rate you from 1 to 5 stars and leave a comment. They can change a
        rating later. Good ratings help sellers trust the route.
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!data && !error ? <div className="h-64 animate-pulse rounded-2xl bg-muted" /> : null}
      {data
        ? blocks.map((type) => (
            <RatingsCard
              key={type}
              title={type === "driver" ? "As a driver" : "As a Pit-Stop Provider"}
              block={data[type]}
              emptySummary={
                type === "driver"
                  ? "No ratings yet. They come in after your deliveries are complete."
                  : "No ratings yet. They come in after the packages you held are delivered."
              }
              orderHref={type === "driver" ? (id) => `/confirmations/order/${id}/tracking` : undefined}
            />
          ))
        : null}
    </div>
  );
}
