"use client";

import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BankAccount, PaymentMode } from "@/types/payouts";

/** Shown wherever money is handled while the server works with Stripe's test keys. */
export function TestModeNote({
  mode,
  className,
  children,
}: {
  mode: PaymentMode | null;
  className?: string;
  /** What to fill in on Stripe's page while testing. */
  children?: ReactNode;
}) {
  if (mode !== "test") return null;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-xl border border-dashed border-sky-500/40 bg-sky-500/5 px-3 py-2 text-xs text-sky-800 dark:text-sky-200",
        className,
      )}
    >
      <FlaskConical className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>
        <span className="font-semibold">Test mode: no real money moves.</span>
        {children ? <> {children}</> : null}
      </span>
    </p>
  );
}

/** "December 18", or "Friday, December 18". Takes a day such as "2026-12-18", or a moment. */
export function longDay(value: string, weekday = false): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", weekday: weekday ? "long" : undefined });
}

/** "Dec 18", for lists. */
export function shortDay(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function bankText(bank: BankAccount): string {
  return `${bank.name} •••• ${bank.last4}`;
}

/** "3 days", "1 hour": waiting times the System Admin sets in hours. */
export function hoursText(hours: number): string {
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24} days`;
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}
