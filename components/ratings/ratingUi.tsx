"use client";

import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { MessageSquareQuote, Star, Truck, Warehouse } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { RatingEntry, RatingSummary, RatingsBlock } from "@/types/rating";

export const SCORE_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"] as const;

const FILLED = "fill-amber-400 text-amber-400 dark:fill-amber-300 dark:text-amber-300";
const EMPTY = "text-muted-foreground/35";

/** Five stars, filled to the score; a fractional average fills part of a star. */
export function StarRow({ score, className, size = "h-4 w-4" }: { score: number; className?: string; size?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${score} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, score - (n - 1)));
        return (
          <span key={n} className={cn("relative inline-block", size)} aria-hidden>
            <Star className={cn("absolute inset-0", size, EMPTY)} />
            {fill > 0 ? (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={cn(size, FILLED)} />
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

/** Pick 1 to 5 stars. Arrow keys move, like a radio group. */
export function StarInput({
  value,
  onChange,
  disabled = false,
  label,
}: {
  value: number;
  onChange: (score: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange(Math.min(5, (value || 0) + 1));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange(Math.max(1, (value || 2) - 1));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHover(0)}
        onKeyDown={onKey}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}, ${SCORE_WORDS[n]}`}
            tabIndex={value ? (value === n ? 0 : -1) : n === 1 ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Star className={cn("h-7 w-7", n <= shown ? FILLED : EMPTY)} />
          </button>
        ))}
      </div>
      <span className={cn("text-sm", shown ? "font-medium" : "text-muted-foreground")} aria-live="polite">
        {shown ? SCORE_WORDS[shown] : "Choose stars"}
      </span>
    </div>
  );
}

/** "4.5" with a star, or a dash when there is nothing yet. */
export function RatingBadge({ average, count }: { average: number | null; count: number }) {
  if (average == null || count === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums" title={`${average.toFixed(1)} of 5 from ${count} rating${count === 1 ? "" : "s"}`}>
      <Star className={cn("h-3.5 w-3.5", FILLED)} aria-hidden />
      <span className="font-medium text-foreground">{average.toFixed(1)}</span>
      <span className="text-xs text-muted-foreground">({count})</span>
    </span>
  );
}

/** The average, its stars, and how many ratings gave each score. */
export function RatingSummaryPanel({ summary, empty }: { summary: RatingSummary; empty: string }) {
  if (summary.count === 0 || summary.average == null) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <Star className="h-4 w-4 shrink-0" />
        {empty}
      </div>
    );
  }
  const most = Math.max(...summary.by_score, 1);
  return (
    <div className="grid max-w-xl gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
      <div className="space-y-1.5 sm:pr-6 sm:text-center">
        <p className="text-4xl font-bold tracking-tight tabular-nums">{summary.average.toFixed(1)}</p>
        <StarRow score={summary.average} />
        <p className="text-xs text-muted-foreground">
          {summary.count} rating{summary.count === 1 ? "" : "s"}
        </p>
      </div>
      <ul className="space-y-1.5" aria-label="Ratings by stars">
        {[5, 4, 3, 2, 1].map((score) => {
          const n = summary.by_score[score - 1] ?? 0;
          const share = summary.count ? Math.round((n / summary.count) * 100) : 0;
          return (
            <li
              key={score}
              className="grid grid-cols-[3.25rem_minmax(0,1fr)_2rem] items-center gap-3 text-xs"
              title={`${score} star${score === 1 ? "" : "s"}: ${n} rating${n === 1 ? "" : "s"} (${share}%)`}
            >
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                {score} <Star className="h-3 w-3" aria-hidden />
              </span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary transition-[width]"
                  style={{ width: n ? `max(${(n / most) * 100}%, 0.5rem)` : "0" }}
                />
              </span>
              <span className="text-right tabular-nums text-muted-foreground">{n}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A card with the average, the spread of scores, and each rating. */
export function RatingsCard({
  title = "Ratings",
  block,
  emptySummary,
  orderHref,
}: {
  title?: string;
  block: RatingsBlock;
  emptySummary: string;
  orderHref?: (orderId: number) => string;
}) {
  const [all, setAll] = useState(false);
  const FIRST = 5;
  const items = all ? block.items : block.items.slice(0, FIRST);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Star className="h-4 w-4 text-primary" aria-hidden /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-5">
        <RatingSummaryPanel summary={block.summary} empty={emptySummary} />
        {block.items.length ? (
          <div className="space-y-3 border-t border-border pt-4">
            <RatingList items={items} mode="received" orderHref={orderHref} />
            {block.items.length > FIRST ? (
              <button
                type="button"
                onClick={() => setAll((v) => !v)}
                className="text-sm font-medium text-primary hover:underline"
                aria-expanded={all}
              >
                {all
                  ? "Show fewer"
                  : `Show all ${block.items.length}${block.summary.count > block.items.length ? " latest" : ""} ratings`}
              </button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** The figure for a stat tile: "4.5" with a star, or a dash. */
export function ratingTileValue(summary: RatingSummary): React.ReactNode {
  if (summary.average == null || summary.count === 0) return "—";
  return (
    <span className="inline-flex items-center gap-1.5">
      {summary.average.toFixed(1)}
      <Star className={cn("h-5 w-5", FILLED)} aria-hidden />
    </span>
  );
}

export function ratingTileHint(summary: RatingSummary): string {
  if (summary.count === 0) return "No ratings yet";
  return `From ${summary.count} rating${summary.count === 1 ? "" : "s"}`;
}

const RATER_LABEL = { buyer: "Buyer", seller: "Seller" } as const;

function when(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * Ratings as a list. "given" shows who was rated (admin order view);
 * "received" shows who rated and the order (admin account tabs, My ratings).
 */
export function RatingList({
  items,
  mode,
  orderHref,
  empty = "No ratings yet.",
}: {
  items: RatingEntry[];
  mode: "given" | "received";
  orderHref?: (orderId: number) => string;
  empty?: string;
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {items.map((r) => {
        const Icon = r.target_type === "driver" ? Truck : Warehouse;
        const subject = r.target_type === "driver" ? r.target_name : r.storage_name ?? "Pit-Stop";
        const changed = new Date(r.updated_at).getTime() - new Date(r.created_at).getTime() > 60_000;
        return (
          <li key={r.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <StarRow score={r.score} size="h-3.5 w-3.5" />
                <span className="text-sm font-medium">{SCORE_WORDS[r.score]}</span>
                {mode === "given" ? <span className="text-sm text-muted-foreground">for {subject}</span> : null}
                {mode === "received" && r.target_type === "pitstop" && r.storage_name ? (
                  <span className="text-sm text-muted-foreground">at {r.storage_name}</span>
                ) : null}
              </div>
              {r.comment ? (
                <p className="flex gap-1.5 text-sm">
                  <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 break-words">{r.comment}</span>
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {r.rater_name} ({RATER_LABEL[r.rater_role]}) ·{" "}
                {mode === "given" ? null : orderHref ? (
                  <>
                    <Link href={orderHref(r.order_id)} className="hover:text-foreground hover:underline">
                      #{r.order_id} {r.order_title}
                    </Link>{" "}
                    ·{" "}
                  </>
                ) : (
                  <>
                    #{r.order_id} {r.order_title} ·{" "}
                  </>
                )}
                {when(r.updated_at)}
                {changed ? " (changed)" : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
