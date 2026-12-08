"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Box, MapPin, Plus, Warehouse } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StorageStatusPill, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Card, CardContent } from "@/components/ui/card";
import { listMyStorages } from "@/lib/mdtmsApi";
import { dimensions, money, slotsSummary } from "@/lib/mdtmsLabels";
import type { PitStopStorage, StorageCounts } from "@/types/mdtms";

export default function MyStoragePage() {
  return (
    <RoleGuard allow={["pitstop"]}>
      <DashboardShell title="My storage" subtitle="Your boxes for driver hand-overs">
        <MyStorage />
      </DashboardShell>
    </RoleGuard>
  );
}

function MyStorage() {
  const [items, setItems] = useState<PitStopStorage[] | null>(null);
  const [summary, setSummary] = useState<StorageCounts | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listMyStorages()
      .then((data) => {
        setItems(data.items);
        setSummary(data.summary);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load storage"));
  }, []);

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-sm">
          {summary ? (
            <>
              <SummaryChip label="Approved" value={summary.approved} tone="text-primary" />
              <SummaryChip label="Waiting" value={summary.pending} tone="text-warning" />
              <SummaryChip label="Drafts" value={summary.draft} tone="text-muted-foreground" />
              {summary.rejected + summary.suspended > 0 ? (
                <SummaryChip label="Needs attention" value={summary.rejected + summary.suspended} tone="text-danger" />
              ) : null}
            </>
          ) : null}
        </div>
        <Link
          href="/pitstop/new"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Add storage box
        </Link>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {items === null && !error ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-48 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : null}

      {items && items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <Warehouse className="h-7 w-7" />
            </span>
            <p className="text-lg font-semibold">Add your first storage box</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Set its size, temperature, opening times and hourly cost. Once the System Admin approves it,
              drivers can choose it as a transfer point.
            </p>
            <Link
              href="/pitstop/new"
              className="mt-2 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Add storage box
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {items && items.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((storage) => (
            <Link key={storage.id} href={`/pitstop/${storage.id}`} className="group">
              <Card className="h-full transition-shadow group-hover:shadow-card-lg">
                <CardContent className="flex h-full flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{storage.name || "Untitled storage box"}</p>
                      <p className="truncate text-xs text-muted-foreground">{storage.company_name}</p>
                    </div>
                    <StorageStatusPill status={storage.status} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <TemperatureBadge temperature={storage.temperature} />
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      <Box className="h-3 w-3" /> {storage.quantity} box{storage.quantity === 1 ? "" : "es"}
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted-foreground">Size</dt>
                    <dd className="text-right">{dimensions(storage.length_in, storage.width_in, storage.depth_in)}</dd>
                    <dt className="text-muted-foreground">Max weight</dt>
                    <dd className="text-right">{storage.max_weight_lbs ? `${storage.max_weight_lbs} lb` : "—"}</dd>
                    <dt className="text-muted-foreground">Slots</dt>
                    <dd className="text-right">{slotsSummary(storage.time_slots)}</dd>
                    <dt className="text-muted-foreground">Rate</dt>
                    <dd className="text-right font-semibold">{money(storage.effective_rate_per_hour, "/h")}</dd>
                  </dl>
                  <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                    <span className="flex min-w-0 items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{storage.address || "No location yet"}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  {storage.missing_fields.length > 0 && storage.status === "draft" ? (
                    <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                      {storage.missing_fields.length} field{storage.missing_fields.length === 1 ? "" : "s"} left before you can submit
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SummaryChip({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5">
      <span className={`font-semibold ${tone}`}>{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}
