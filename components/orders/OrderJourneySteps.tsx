import { Check, XCircle, type LucideIcon } from "lucide-react";
import type { OrderJourney } from "@/lib/orderJourney";
import { cn } from "@/lib/utils";

/** Numbered steps for an order, or a closed notice when it was cancelled or turned down. */
export function OrderJourneySteps({
  journey,
  closedTitle,
  closedReason,
}: {
  journey: OrderJourney;
  closedTitle: string;
  closedReason?: string | null;
}) {
  if (journey.closed) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-red-500/25 bg-red-500/5 p-4 text-sm">
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">{closedTitle}</p>
          {closedReason ? <p className="text-muted-foreground">Reason: {closedReason}</p> : null}
        </div>
      </div>
    );
  }
  return (
    <ol className="relative grid gap-4 sm:grid-flow-col sm:auto-cols-fr sm:gap-2">
      {journey.steps.map((step, i) => (
        <li key={step.key} className="flex items-center gap-3 sm:flex-col sm:items-center sm:text-center">
          <span
            className={cn(
              "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
              step.state === "done" && "border-primary bg-primary text-primary-foreground",
              step.state === "current" && "border-primary bg-card text-primary ring-4 ring-primary/15",
              step.state === "upcoming" && "border-border bg-card text-muted-foreground",
            )}
          >
            {step.state === "done" ? <Check className="h-4 w-4" /> : i + 1}
          </span>
          <span className={cn("text-sm", step.state === "upcoming" ? "text-muted-foreground" : "font-medium")}>
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** An icon, a small label and a value. */
export function OrderFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="text-sm font-medium break-words">{value}</div>
      </div>
    </div>
  );
}

/** A label on the left and a value on the right. */
export function OrderRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
