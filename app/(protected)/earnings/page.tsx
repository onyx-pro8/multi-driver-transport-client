"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, Wallet } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { EarningsChart, EarningsTable } from "@/components/earnings/EarningsChart";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { getEarnings } from "@/lib/paymentApi";
import { cn } from "@/lib/utils";
import type { EarningsGroup, EarningsItem, EarningsReport, EarningsTone } from "@/types/payment";

export default function EarningsPage() {
  return (
    <RoleGuard allow={["sender", "driver", "pitstop", "admin"]}>
      <DashboardShell title="Earnings" subtitle="Per order and per period">
        <Earnings />
      </DashboardShell>
    </RoleGuard>
  );
}

type Preset = "7" | "30" | "90" | "year" | "custom";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function presetRange(preset: Exclude<Preset, "custom">): { from: string; to: string } {
  const today = new Date();
  const from = new Date(today);
  if (preset === "year") from.setMonth(0, 1);
  else from.setDate(from.getDate() - (Number(preset) - 1));
  return { from: ymd(from), to: ymd(today) };
}

const PRESETS: { key: Exclude<Preset, "custom">; label: string }[] = [
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
  { key: "year", label: "This year" },
];

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const TONE: Record<EarningsTone, StatusTone> = {
  success: "success",
  waiting: "waiting",
  danger: "danger",
  neutral: "neutral",
  done: "done",
  transit: "transit",
};

const GROUP_WORD: Record<EarningsGroup, string> = { day: "day", week: "week", month: "month" };

function Earnings() {
  const { user } = useAuth();
  const [preset, setPreset] = useState<Preset>("30");
  const [range, setRange] = useState(() => presetRange("30"));
  const [group, setGroup] = useState<EarningsGroup | "auto">("auto");
  const [report, setReport] = useState<EarningsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState<"chart" | "table">("chart");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await getEarnings({ ...range, group: group === "auto" ? undefined : group }));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load earnings");
    } finally {
      setLoading(false);
    }
  }, [range, group]);

  useEffect(() => {
    void load();
  }, [load]);

  const choose = (key: Exclude<Preset, "custom">) => {
    setPreset(key);
    setRange(presetRange(key));
  };

  const periodTotal = useMemo(() => (report ? report.periods.reduce((s, p) => s + p.amount, 0) : 0), [report]);

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      {/* One filter row: date range first, then grouping. */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <ChoiceChip key={p.key} active={preset === p.key} onClick={() => choose(p.key)}>
              {p.label}
            </ChoiceChip>
          ))}
          <ChoiceChip active={preset === "custom"} onClick={() => setPreset("custom")}>
            Custom
          </ChoiceChip>
        </div>
        {preset === "custom" ? (
          <div className="flex items-center gap-2">
            <Input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} className="w-40" aria-label="From" />
            <span className="text-sm text-muted-foreground">to</span>
            <Input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} className="w-40" aria-label="To" />
          </div>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Group by</span>
          <Select value={group} onChange={(e) => setGroup(e.target.value as EarningsGroup | "auto")} className="w-32" aria-label="Group by">
            <option value="auto">Auto</option>
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </Select>
        </div>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!report && !error ? <div className="h-80 animate-pulse rounded-2xl bg-muted" /> : null}

      {report ? (
        <div className={cn("space-y-6 transition-opacity", loading && "opacity-60")}>
          <div className={cn("grid gap-4 sm:grid-cols-2", report.totals.length >= 4 ? "xl:grid-cols-5" : report.totals.length === 3 ? "xl:grid-cols-3" : "xl:grid-cols-2")}>
            {report.totals.map((t, i) => (
              <Card key={t.key} className={cn(i === 0 && "border-primary/40")}>
                <CardContent className="space-y-1 p-5">
                  <p className="text-sm text-muted-foreground">{t.label}</p>
                  <p className={cn("font-bold tracking-tight", i === 0 ? "text-3xl" : "text-2xl")}>{money(t.amount)}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.count} {t.count === 1 ? "entry" : "entries"} · {t.hint}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {report.measure} per {GROUP_WORD[report.group]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(`${report.from}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} –{" "}
                    {new Date(`${report.to}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} ·{" "}
                    {money(periodTotal)} in total
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-border p-0.5 text-xs" role="group" aria-label="View">
                  {(["chart", "table"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      aria-pressed={view === v}
                      className={cn("rounded-md px-3 py-1 font-medium capitalize", view === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              {view === "chart" ? <EarningsChart periods={report.periods} unit={report.measure} /> : <EarningsTable periods={report.periods} />}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
                <p className="font-semibold">By order</p>
                <p className="text-xs text-muted-foreground">{report.items.length} in this range</p>
              </div>
              {report.items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
                    <Wallet className="h-6 w-6" />
                  </span>
                  <p className="font-medium">Nothing in this range</p>
                  <p className="text-sm text-muted-foreground">Try a longer range.</p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {report.items.map((item) => (
                    <ItemRow key={item.id} item={item} href={orderHref(user?.role, item)} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function orderHref(role: string | undefined, item: EarningsItem): string {
  if (role === "driver") return `/confirmations/order/${item.order_id}/tracking`;
  if (role === "pitstop") return "/pitstop/packages";
  return `/orders/${item.order_id}`;
}

function ItemRow({ item, href }: { item: EarningsItem; href: string }) {
  const [open, setOpen] = useState(false);
  const hasBreakdown = item.breakdown.length > 0;
  return (
    <li className="px-5 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="w-24 shrink-0 text-xs text-muted-foreground">
          {new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <span className="text-muted-foreground">#{item.order_id}</span> {item.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
        </div>
        <StatusPill tone={TONE[item.tone]} dot>
          {item.status}
        </StatusPill>
        <p className={cn("w-24 shrink-0 text-right text-sm font-semibold tabular-nums", !item.counted && "text-muted-foreground")}>{money(item.amount)}</p>
        <div className="flex shrink-0 items-center gap-1">
          {hasBreakdown ? (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label="Show the breakdown"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
            </button>
          ) : null}
          <Link href={href} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Open order ${item.order_id}`}>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
      {open ? (
        <dl className="mt-2 grid gap-1 rounded-lg bg-muted/60 px-3 py-2 text-xs sm:ml-28 sm:max-w-sm">
          {item.breakdown.map((b) => (
            <div key={b.label} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{b.label}</dt>
              <dd className="font-medium tabular-nums">{b.amount < 0 ? `−${money(-b.amount)}` : money(b.amount)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}
