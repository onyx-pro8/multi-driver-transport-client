"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Pause, Play, Search, X } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StorageStatusPill, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  adminListStorages,
  adminReviewStorage,
  adminUpdateStorageRates,
  getMdtmsSettings,
  updateMdtmsSettings,
} from "@/lib/mdtmsApi";
import {
  STORAGE_FIELD_LABELS,
  TEMPERATURES,
  TEMPERATURE_LABELS,
  dimensions,
  money,
  slotsSummary,
} from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn, formatDate } from "@/lib/utils";
import type { MdtmsSettings, PitStopStorage, StorageStatus, Temperature } from "@/types/mdtms";

const PitStopMap = dynamic(() => import("@/components/map/PitStopMap").then((m) => m.PitStopMap), {
  ssr: false,
  loading: () => <div className="h-[220px] rounded-2xl bg-muted animate-pulse" />,
});

const TABS: { id: StorageStatus | "all"; label: string }[] = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Approved" },
  { id: "suspended", label: "Suspended" },
  { id: "rejected", label: "Rejected" },
  { id: "draft", label: "Drafts" },
  { id: "all", label: "All" },
];

export default function AdminPitStopsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="Pit-Stop storage" subtitle="Approve boxes and set their rates">
        <Suspense fallback={null}>
          <AdminPitStops />
        </Suspense>
      </DashboardShell>
    </RoleGuard>
  );
}

function AdminPitStops() {
  const params = useSearchParams();
  const focusId = Number(params.get("storage")) || null;
  const ownerId = Number(params.get("owner")) || undefined;
  const [tab, setTab] = useState<StorageStatus | "all">(focusId || ownerId ? "all" : "pending");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PitStopStorage[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(focusId);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    adminListStorages({ status: tab === "all" ? undefined : tab, q: q || undefined, owner_user_id: ownerId })
      .then((data) => {
        setItems(data.items);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load storage"));
  }, [tab, q, ownerId]);

  useEffect(() => {
    const timer = window.setTimeout(load, 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  const selected = useMemo(() => items?.find((s) => s.id === selectedId) ?? null, [items, selectedId]);

  function replace(updated: PitStopStorage) {
    setItems((current) => current?.map((s) => (s.id === updated.id ? updated : s)) ?? null);
  }

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <BaseRatesCard />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
            <div className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    tab === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="relative ml-auto w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search provider or address" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {error ? <p className="p-4 text-sm text-danger">{error}</p> : null}
          <div className="divide-y divide-border">
            {items === null && !error ? (
              <div className="p-6"><div className="h-24 rounded-xl bg-muted animate-pulse" /></div>
            ) : null}
            {items && items.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">No storage boxes here.</p>
            ) : null}
            {items?.map((storage) => (
              <button
                key={storage.id}
                type="button"
                onClick={() => setSelectedId(storage.id)}
                className={cn(
                  "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 text-left transition-colors sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]",
                  storage.id === selectedId ? "bg-accent" : "hover:bg-muted/60",
                )}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{storage.name || "Untitled"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {storage.company_name} · {storage.owner_name}
                  </p>
                </div>
                <p className="hidden truncate text-sm text-muted-foreground sm:block">{storage.address || "—"}</p>
                <span className="hidden text-sm font-semibold sm:block">{money(storage.effective_rate_per_hour, "/h")}</span>
                <StorageStatusPill status={storage.status} />
              </button>
            ))}
          </div>
        </Card>

        <div className="xl:sticky xl:top-4 xl:self-start">
          {selected ? (
            <StorageReview key={selected.id} storage={selected} onChange={replace} onReviewed={load} />
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Select a storage box to see every field, set the system rate and approve it.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function StorageReview({
  storage,
  onChange,
  onReviewed,
}: {
  storage: PitStopStorage;
  onChange: (storage: PitStopStorage) => void;
  onReviewed: () => void;
}) {
  const [systemRate, setSystemRate] = useState(
    storage.system_rate_override == null ? "" : String(storage.system_rate_override),
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function saveRates(input: { system_rate_per_hour?: number | null; use_system_rate?: boolean }) {
    setBusy("rates");
    try {
      onChange(await adminUpdateStorageRates(storage.id, input));
      showToast("Rate updated", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update the rate", "error");
    } finally {
      setBusy(null);
    }
  }

  async function review(action: "approve" | "reject" | "suspend" | "reinstate") {
    setBusy(action);
    try {
      onChange(await adminReviewStorage(storage.id, action, note || undefined));
      setNote("");
      showToast(`Storage box ${action === "approve" ? "approved" : action === "reinstate" ? "reinstated" : action === "reject" ? "rejected" : "suspended"}`, "success");
      onReviewed();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update the storage box", "error");
    } finally {
      setBusy(null);
    }
  }

  const rows: [string, string][] = [
    ["Provider", `${storage.owner_name}${storage.owner_email ? ` · ${storage.owner_email}` : ""}`],
    ["Company", storage.company_name || "—"],
    ["Address", storage.address || "—"],
    ["GPS", storage.lat != null && storage.lng != null ? `${storage.lat.toFixed(5)}, ${storage.lng.toFixed(5)}` : "—"],
    ["Dimensions", dimensions(storage.length_in, storage.width_in, storage.depth_in)],
    ["Max weight", storage.max_weight_lbs ? `${storage.max_weight_lbs} lb` : "—"],
    ["Quantity", String(storage.quantity)],
    ["Available", storage.available_from ? `${storage.available_from}${storage.available_until ? ` → ${storage.available_until}` : " onward"}` : "—"],
    ["Time slots", slotsSummary(storage.time_slots)],
    ["Submitted", storage.submitted_at ? formatDate(storage.submitted_at) : "—"],
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{storage.name || "Untitled storage box"}</CardTitle>
            <div className="mt-2 flex flex-wrap gap-2">
              <StorageStatusPill status={storage.status} />
              <TemperatureBadge temperature={storage.temperature} />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 p-5">
        {storage.lat != null ? <PitStopMap storages={[storage]} height={200} /> : null}

        <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>

        {storage.missing_fields.length > 0 ? (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Missing: {storage.missing_fields.map((f) => STORAGE_FIELD_LABELS[f] ?? f).join(", ")}
          </p>
        ) : null}

        <div className="space-y-3 rounded-2xl border border-border p-4">
          <p className="text-sm font-semibold">Rates (cost per hour)</p>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">User&apos;s set rate</span>
            <span className="font-medium">{money(storage.user_rate_per_hour)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <label htmlFor="system-rate" className="text-muted-foreground">System&apos;s rate</label>
            <div className="flex items-center gap-2">
              <Input
                id="system-rate"
                type="number"
                min={0}
                step={0.05}
                className="h-9 w-28"
                placeholder={storage.system_rate_per_hour.toFixed(2)}
                value={systemRate}
                onChange={(e) => setSystemRate(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => saveRates({ system_rate_per_hour: systemRate.trim() === "" ? null : Number(systemRate) })}
              >
                Save
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Empty uses the {TEMPERATURE_LABELS[storage.temperature].toLowerCase()} base rate.
          </p>
          <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
            <span className="font-medium">System rate enable</span>
            <Switch
              checked={storage.use_system_rate}
              disabled={busy !== null}
              onCheckedChange={(checked) => saveRates({ use_system_rate: checked })}
              aria-label="Charge the system rate"
            />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-accent px-3 py-2 text-sm">
            <span>Charged</span>
            <span className="font-semibold text-primary">
              {money(storage.effective_rate_per_hour, "/h")} · {storage.rate_source === "system" ? "system rate" : "user's rate"}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <textarea
            className="min-h-[72px] w-full rounded-xl border border-border bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            placeholder="Note to the provider (needed to reject or suspend)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {storage.status === "pending" || storage.status === "rejected" ? (
              <Button onClick={() => review("approve")} disabled={busy !== null || storage.missing_fields.length > 0}>
                <Check className="h-4 w-4" /> Approve
              </Button>
            ) : null}
            {storage.status === "pending" ? (
              <Button variant="outline" onClick={() => review("reject")} disabled={busy !== null || !note.trim()}>
                <X className="h-4 w-4" /> Reject
              </Button>
            ) : null}
            {storage.status === "approved" ? (
              <Button variant="outline" onClick={() => review("suspend")} disabled={busy !== null || !note.trim()}>
                <Pause className="h-4 w-4" /> Suspend
              </Button>
            ) : null}
            {storage.status === "suspended" ? (
              <Button onClick={() => review("reinstate")} disabled={busy !== null}>
                <Play className="h-4 w-4" /> Reinstate
              </Button>
            ) : null}
          </div>
          {storage.review_note ? (
            <p className="text-xs text-muted-foreground">Last note: {storage.review_note}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function BaseRatesCard() {
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const [draft, setDraft] = useState<Record<Temperature, string>>({ normal: "", chilled: "", frozen: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMdtmsSettings()
      .then((value) => {
        setSettings(value);
        setDraft({
          normal: String(value.storage_base_rates.normal),
          chilled: String(value.storage_base_rates.chilled),
          frozen: String(value.storage_base_rates.frozen),
        });
      })
      .catch(() => setSettings(null));
  }, []);

  async function save() {
    setSaving(true);
    try {
      const next = await updateMdtmsSettings({
        storage_base_rates: {
          normal: Number(draft.normal),
          chilled: Number(draft.chilled),
          frozen: Number(draft.frozen),
        },
      });
      setSettings(next);
      showToast("System storage rates saved", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save rates", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="bg-leaf-banner">
      <CardContent className="flex flex-wrap items-end gap-4 p-5">
        <div className="mr-auto">
          <p className="font-semibold">System storage rates</p>
          <p className="text-sm text-muted-foreground">
            Base cost per hour, charged for boxes with Use system rate on. Also in{" "}
            <Link href="/admin/settings" className="text-primary hover:underline">
              System settings
            </Link>
            .
          </p>
        </div>
        {TEMPERATURES.map((temp) => (
          <label key={temp} className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">{TEMPERATURE_LABELS[temp]}</span>
            <div className="relative w-28">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
              <Input
                type="number"
                min={0}
                step={0.05}
                className="pl-7"
                value={draft[temp]}
                onChange={(e) => setDraft((current) => ({ ...current, [temp]: e.target.value }))}
                disabled={!settings}
              />
            </div>
          </label>
        ))}
        <Button onClick={save} disabled={!settings || saving}>{saving ? "Saving…" : "Save rates"}</Button>
      </CardContent>
    </Card>
  );
}
