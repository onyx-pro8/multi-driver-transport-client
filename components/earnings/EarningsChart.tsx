"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { EarningsPeriod } from "@/types/payment";

const PLOT_HEIGHT = 180;

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Axis money: whole dollars, compact from 10,000. */
function tick(n: number): string {
  if (n >= 10_000) return `$${Math.round(n / 1000)}K`;
  const cents = Number.isInteger(n) ? 0 : 2;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: cents })}`;
}

/** A round top for the axis: 1, 2, 2.5 or 5 times a power of ten, split into four steps. */
function niceMax(max: number): number {
  if (max <= 0) return 4;
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  return step * 4;
}

/**
 * One series over time: a column per period, in the brand green. The tallest
 * column carries its value; every value is in the tooltip (hover or focus) and
 * the table view.
 */
export function EarningsChart({ periods, unit }: { periods: EarningsPeriod[]; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  const { top, ticks, peak } = useMemo(() => {
    const max = Math.max(0, ...periods.map((p) => p.amount));
    const t = niceMax(max);
    return {
      top: t,
      ticks: [0, 1, 2, 3, 4].map((i) => (t / 4) * i),
      peak: max > 0 ? periods.findIndex((p) => p.amount === max) : -1,
    };
  }, [periods]);
  // Label every period while they fit; otherwise every nth, always the last.
  const every = Math.max(1, Math.ceil(periods.length / 10));

  return (
    <div className="flex gap-3">
      {/* Y axis */}
      <div className="relative shrink-0 text-right text-[11px] tabular-nums text-muted-foreground" style={{ height: PLOT_HEIGHT, width: 44 }}>
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: PLOT_HEIGHT - (t / top) * PLOT_HEIGHT }}>
            {tick(t)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height: PLOT_HEIGHT }}>
          {/* Hairline grid, one step off the surface */}
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-border" style={{ top: PLOT_HEIGHT - (t / top) * PLOT_HEIGHT }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-end" role="list" aria-label={`${unit} per period`}>
            {periods.map((p, i) => {
              const h = p.amount > 0 ? Math.max(2, (p.amount / top) * PLOT_HEIGHT) : 0;
              const isActive = active === i;
              return (
                <div
                  key={p.key}
                  role="listitem"
                  tabIndex={0}
                  aria-label={`${p.label}: ${money(p.amount)}, ${p.count} ${p.count === 1 ? "entry" : "entries"}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive((a) => (a === i ? null : a))}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-px outline-none"
                >
                  {/* Hover wash: the whole band is the hit target */}
                  <span className={cn("absolute inset-0 rounded-md transition-colors", isActive && "bg-muted/70")} aria-hidden />
                  {i === peak && !isActive ? (
                    <span
                      className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-foreground"
                      style={{ bottom: h + 4 }}
                    >
                      {money(p.amount)}
                    </span>
                  ) : null}
                  <span
                    className={cn("relative w-full max-w-[24px] rounded-t-[4px] bg-primary transition-opacity", isActive && "opacity-80")}
                    style={{ height: h }}
                    aria-hidden
                  />
                  {isActive ? (
                    <span
                      className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-card px-3 py-2 text-left shadow-card-lg"
                      style={{ bottom: Math.min(h + 8, PLOT_HEIGHT - 48) }}
                      role="tooltip"
                    >
                      <span className="block text-sm font-semibold text-foreground">{money(p.amount)}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {p.label} · {p.count} {p.count === 1 ? "entry" : "entries"}
                      </span>
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
        {/* X axis band, part of the container's height */}
        <div className="mt-2 flex text-[11px] text-muted-foreground">
          {periods.map((p, i) => (
            <span key={p.key} className="min-w-0 flex-1 truncate px-0.5 text-center">
              {i % every === 0 || i === periods.length - 1 ? shortLabel(p.label) : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** "Week of Dec 7" → "Dec 7" on the axis; the tooltip keeps the full label. */
function shortLabel(label: string): string {
  return label.replace(/^Week of /, "");
}

export function EarningsTable({ periods }: { periods: EarningsPeriod[] }) {
  return (
    <div className="max-h-72 overflow-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Period</th>
            <th className="px-3 py-2 text-right font-medium">Entries</th>
            <th className="px-3 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.key} className="border-t border-border">
              <td className="px-3 py-2">{p.label}</td>
              <td className="px-3 py-2 text-right tabular-nums">{p.count}</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{money(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
