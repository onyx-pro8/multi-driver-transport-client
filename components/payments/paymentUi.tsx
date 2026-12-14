"use client";

import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import type { StatusTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";
import type { OrderRefund } from "@/types/payment";
import type { BankAccount, PaymentMode, RegistrationStatus } from "@/types/payouts";

/** Where somebody stands with their registration for payouts. */
export const REGISTRATION_PILLS: Record<RegistrationStatus, { tone: StatusTone; label: string }> = {
  none: { tone: "neutral", label: "Not registered" },
  incomplete: { tone: "waiting", label: "Not finished" },
  in_review: { tone: "transit", label: "Being checked" },
  active: { tone: "success", label: "Registered" },
  restricted: { tone: "danger", label: "Needs attention" },
  closed: { tone: "danger", label: "Closed" },
};

/** Where money is that goes back to a buyer's card. */
export const REFUND_PILLS: Record<OrderRefund["status"], { tone: StatusTone; label: string }> = {
  on_its_way: { tone: "transit", label: "Being sent" },
  done: { tone: "success", label: "Sent back" },
  failed: { tone: "danger", label: "Did not arrive" },
};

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

/** The server's reasons start small, because they also stand inside its messages. */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A reason as a sentence of its own. */
export const sentence = (text: string) => (/[.!?]$/.test(text) ? capital(text) : `${capital(text)}.`);

export function bankText(bank: BankAccount): string {
  return `${bank.name} •••• ${bank.last4}`;
}

/** "3 days", "1 hour": waiting times the System Admin sets in hours. */
export function hoursText(hours: number): string {
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24} days`;
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}
