import Image from "next/image";
import { Check, Truck } from "lucide-react";
import catVegetables from "@/assets/photos/cat-vegetables.webp";
import { cn } from "@/lib/utils";

/**
 * An illustration of one delivery as the Track page shows it: the route
 * from pick-up through a Pit-Stop to the buyer, the leg being driven now,
 * and the order bar. Drawn in SVG and HTML so it follows light and dark mode.
 */
export function RoutePreview({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-card-lg",
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 560 230" className="block h-auto w-full">
        <rect width="560" height="230" className="fill-muted" />
        {/* Parks and blocks */}
        <rect x="150" y="150" width="110" height="80" rx="6" fill="#2ea043" fillOpacity="0.12" />
        <rect x="395" y="118" width="120" height="70" rx="6" fill="#2ea043" fillOpacity="0.09" />
        {/* Streets */}
        <g className="stroke-card" strokeLinecap="round" fill="none">
          <path d="M0 62 H560" strokeWidth="9" />
          <path d="M0 140 H560" strokeWidth="6" />
          <path d="M0 206 H560" strokeWidth="5" />
          <path d="M110 0 V230" strokeWidth="6" />
          <path d="M300 0 V230" strokeWidth="9" />
          <path d="M450 0 V230" strokeWidth="5" />
          <path d="M-10 250 L560 18" strokeWidth="7" />
        </g>
        <g className="stroke-border" strokeLinecap="round" fill="none" strokeWidth="1.2">
          <path d="M0 101 H560" />
          <path d="M0 176 H560" />
          <path d="M205 0 V230" />
          <path d="M375 0 V230" />
          <path d="M520 0 V230" />
        </g>

        {/* The route: leg 1 done, leg 2 being driven, the rest still to go */}
        <path d="M68 186 C 128 186, 170 122, 262 112" fill="none" stroke="#2ea043" strokeWidth="5" strokeLinecap="round" />
        <path d="M262 112 C 312 107, 338 96, 372 84" fill="none" stroke="#d29922" strokeWidth="6" strokeLinecap="round" />
        <path
          d="M372 84 C 410 70, 440 54, 488 50"
          fill="none"
          stroke="#8b949e"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="7 9"
        />

        {/* Pick-up */}
        <circle cx="68" cy="186" r="13" fill="#238636" stroke="#fff" strokeWidth="2.5" />
        <text x="68" y="190.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
          A
        </text>
        {/* Pit-Stop */}
        <circle cx="262" cy="112" r="13" fill="#b7791f" stroke="#fff" strokeWidth="2.5" />
        <path
          d="M255.5 117.5v-7l6.5-3.6 6.5 3.6v7M258.6 117.5v-4.2h6.8v4.2"
          fill="none"
          stroke="#fff"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Truck on leg 2 */}
        <g transform="translate(355 67)">
          <rect width="34" height="34" rx="10" fill="#d29922" stroke="#fff" strokeWidth="2.5" />
          <g transform="translate(8 8) scale(0.75)" fill="none" stroke="#171a17" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
            <path d="M15 18H9" />
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
            <circle cx="17" cy="18" r="2" />
            <circle cx="7" cy="18" r="2" />
          </g>
        </g>
        {/* Buyer */}
        <circle cx="488" cy="50" r="13" className="fill-foreground" stroke="#fff" strokeWidth="2.5" />
        <text x="488" y="54.5" textAnchor="middle" fontSize="12" fontWeight="700" className="fill-background">
          B
        </text>

        <g fontSize="11" fontWeight="600" className="fill-foreground">
          <text x="88" y="210">Pick-up</text>
          <text x="226" y="90">Pit-Stop</text>
          <text x="440" y="84">Buyer</text>
        </g>
      </svg>

      <div className="space-y-3 border-t border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-muted">
              <Image src={catVegetables} alt="" fill sizes="44px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-muted-foreground">PKG-00128 · 3 boxes</p>
              <p className="text-sm font-semibold leading-tight">Garden vegetables</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:text-sky-300">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> On the way
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-xs sm:grid-cols-4">
          {[
            ["From", "Orchard Rd"],
            ["To", "Hill St"],
            ["Weight", "9 lb"],
            ["Date", "Tue · Noon"],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="truncate font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-[55%] rounded-full bg-primary" />
          </div>
          <span className="text-xs font-semibold tabular-nums">55%</span>
        </div>
        {compact ? null : (
          <ul className="grid gap-2 text-xs sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-3 w-3" />
              </span>
              <span className="min-w-0 truncate">
                <span className="font-medium">Sam</span> <span className="text-muted-foreground">· Leg 1 done</span>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white">
                <Truck className="h-3 w-3" />
              </span>
              <span className="min-w-0 truncate">
                <span className="font-medium">Maya</span> <span className="text-muted-foreground">· Carrying leg 2</span>
              </span>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
