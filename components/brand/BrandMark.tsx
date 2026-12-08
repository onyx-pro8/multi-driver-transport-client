import { cn } from "@/lib/utils";

/**
 * MDTMS mark: two fresh-green leaves over a route line with three stops
 * (pickup, Pit-Stop transfer, delivery). Pure SVG so it stays sharp and
 * follows light/dark mode.
 */
export function BrandMark({ className, title = "MDTMS" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 40 40" role="img" aria-label={title} className={cn("h-9 w-9", className)}>
      <rect width="40" height="40" rx="11" fill="#238636" />
      <path d="M20.4 18.6c-.2-5.4 3.1-9.2 8.9-9.9.5 5.9-3.2 9.6-8.9 9.9Z" fill="#E9F4E7" />
      <path d="M19.4 18.6c.1-4.4-2.6-7.6-7.4-8.2-.4 4.9 2.6 8 7.4 8.2Z" fill="#B9E3B6" />
      <path
        d="M8.5 29.5h7.2c1.6 0 2.4-.8 3.3-2.2l.9-1.4c.9-1.4 1.7-2.1 3.3-2.1h8.3"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="8.5" cy="29.5" r="2.2" fill="#FFFFFF" />
      <circle cx="20" cy="25.2" r="2.2" fill="#171A17" stroke="#FFFFFF" strokeWidth="1.4" />
      <circle cx="31.5" cy="23.8" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function BrandWordmark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="leading-tight">
        <span className={cn("block text-sm font-bold tracking-tight", inverted ? "text-white" : "text-foreground")}>
          MDTMS
        </span>
        <span className={cn("block text-[11px]", inverted ? "text-white/60" : "text-muted-foreground")}>
          Multi-Driver Transport
        </span>
      </span>
    </span>
  );
}
