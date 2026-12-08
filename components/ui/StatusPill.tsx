import { cn } from "@/lib/utils";

/**
 * Rounded status label used across shipments, segments, storage and requests.
 * Tones follow the sample logistics design: blue = moving, charcoal = done,
 * green = good/stored, amber = waiting, red = problem.
 */
export type StatusTone = "transit" | "done" | "success" | "waiting" | "danger" | "neutral" | "brand";

const TONES: Record<StatusTone, string> = {
  transit: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-1 ring-inset ring-sky-500/25",
  done: "bg-charcoal text-white dark:bg-white/90 dark:text-charcoal",
  success: "bg-brand-100 text-brand-700 ring-1 ring-inset ring-brand-600/20 dark:bg-brand-500/15 dark:text-brand-300",
  waiting: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-500/25",
  danger: "bg-red-500/10 text-red-700 dark:text-red-300 ring-1 ring-inset ring-red-500/25",
  neutral: "bg-muted text-muted-foreground ring-1 ring-inset ring-border",
  brand: "bg-primary text-primary-foreground",
};

const DOT: Record<StatusTone, string> = {
  transit: "bg-sky-500",
  done: "bg-brand-400",
  success: "bg-brand-500",
  waiting: "bg-amber-500",
  danger: "bg-red-500",
  neutral: "bg-muted-foreground/60",
  brand: "bg-white",
};

export function StatusPill({
  tone = "neutral",
  children,
  dot = false,
  className,
}: {
  tone?: StatusTone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", DOT[tone])} /> : null}
      {children}
    </span>
  );
}

/** Map a shipment tracking status to a pill tone and a buyer-friendly label. */
export function trackingStatusPill(status: string | null | undefined): { tone: StatusTone; label: string } {
  switch ((status ?? "").toUpperCase()) {
    case "AWAITING_CONNECT":
      return { tone: "waiting", label: "Waiting for seller" };
    case "REJECTED":
      return { tone: "danger", label: "Rejected" };
    case "CONFIRMED":
      return { tone: "success", label: "Confirmed" };
    case "ROUTES_IN_PROGRESS":
      return { tone: "waiting", label: "Finding drivers" };
    case "ROUTES_READY":
      return { tone: "success", label: "Route ready" };
    case "PICKUP_AVAILABLE":
      return { tone: "waiting", label: "Ready for pickup" };
    case "PICKED_UP":
      return { tone: "transit", label: "Picked up" };
    case "IN_TRANSIT":
      return { tone: "transit", label: "In transit" };
    case "PAYMENT_DELIVERED":
      return { tone: "transit", label: "Payment delivered" };
    case "DELIVERED":
      return { tone: "done", label: "Delivered" };
    case "CANCELLED":
      return { tone: "danger", label: "Cancelled" };
    default:
      return { tone: "neutral", label: status ? status.replace(/_/g, " ").toLowerCase() : "Unknown" };
  }
}
