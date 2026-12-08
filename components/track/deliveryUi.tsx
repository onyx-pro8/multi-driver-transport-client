import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, MapPin, Package, Plane, Ship, Truck, Warehouse, Weight } from "lucide-react";
import { shortDate } from "@/components/orders/BuyerOrderCard";
import { ProductThumb } from "@/components/products/productUi";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { TIME_SLOT_LABELS } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type { DeliveryLeg, DeliveryStage, DeliveryStop, TrackedDelivery } from "@/types/dashboard";
import type { TimeSlot } from "@/types/mdtms";

export const STAGES: { stage: DeliveryStage; label: string; tone: StatusTone }[] = [
  { stage: "on_the_way", label: "On the way", tone: "transit" },
  { stage: "scheduled", label: "Scheduled", tone: "success" },
  { stage: "delivered", label: "Delivered", tone: "done" },
];

const STAGE_META = Object.fromEntries(STAGES.map((s) => [s.stage, s])) as Record<
  DeliveryStage,
  (typeof STAGES)[number]
>;

/** Where a delivery opens for this role: the seller's order, the buyer's purchase or the driver's job. */
export function deliveryHref(role: UserRole | undefined, orderId: number): string {
  if (role === "receiver") return `/purchases/${orderId}`;
  if (role === "driver") return `/confirmations/order/${orderId}/tracking`;
  return `/orders/${orderId}`;
}

export function StageBadge({ stage }: { stage: DeliveryStage }) {
  const meta = STAGE_META[stage];
  return (
    <StatusPill tone={meta.tone} dot>
      {meta.label}
    </StatusPill>
  );
}

export function DeliveryProgress({ value, className }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label="Delivery progress"
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** "Tue, Dec 8 · Noon" for planned days, "Sun, Dec 6" once delivered. */
export function deliveryDay(d: TrackedDelivery): string {
  if (d.stage === "delivered" && d.delivered_at) return shortDate(d.delivered_at);
  if (!d.delivery_date) return "Not set";
  const slot = d.delivery_slot && d.delivery_slot in TIME_SLOT_LABELS ? TIME_SLOT_LABELS[d.delivery_slot as TimeSlot] : null;
  return slot ? `${shortDate(d.delivery_date)} · ${slot}` : shortDate(d.delivery_date);
}

/** One delivery in the list: package, item, where it is, from and to, progress. */
export function DeliveryCard({
  delivery,
  active,
  onSelect,
}: {
  delivery: TrackedDelivery;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "w-full rounded-2xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        active ? "border-primary bg-accent shadow-card" : "border-border bg-card hover:border-primary/40"
      )}
    >
      <div className="flex items-start gap-3">
        <ProductThumb url={delivery.image_url} category={delivery.category} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-medium text-muted-foreground">{delivery.package_number}</span>
            <StageBadge stage={delivery.stage} />
          </div>
          <p className="mt-0.5 truncate font-semibold">{delivery.title}</p>
          <p className="truncate text-xs text-muted-foreground">{delivery.stage_label}</p>
        </div>
      </div>
      <ol className="mt-3 space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full border-2 border-primary" aria-hidden />
          <span className="truncate">{delivery.from_label}</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" aria-hidden />
          <span className="truncate">{delivery.to_label}</span>
        </li>
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <DeliveryProgress value={delivery.progress} />
        <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums">{delivery.progress}%</span>
      </div>
    </button>
  );
}

function BarFact({
  icon,
  label,
  value,
  sub,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 truncate text-sm font-semibold" title={value}>
        {value}
      </dd>
      {sub ? <dd className="truncate text-xs text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}

function stopName(stop: DeliveryStop | undefined): string {
  if (!stop) return "—";
  if (stop.kind === "pickup") return "Pick-up";
  if (stop.kind === "dropoff") return "Buyer";
  return stop.label;
}

const LEG_TEXT: Record<DeliveryLeg["state"], string> = {
  done: "Done",
  carrying: "Carrying it",
  waiting: "Not started",
};

function LegRow({ leg, from, to }: { leg: DeliveryLeg; from?: DeliveryStop; to?: DeliveryStop }) {
  return (
    <li className="flex items-center gap-3 py-2 text-sm">
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
          leg.state === "done" && "bg-primary text-primary-foreground",
          leg.state === "carrying" && "bg-amber-500 text-white",
          leg.state === "waiting" && "border border-dashed border-muted-foreground/60 text-muted-foreground"
        )}
        aria-hidden
      >
        {leg.state === "done" ? <Check className="h-3.5 w-3.5" /> : leg.state === "carrying" ? <Truck className="h-3.5 w-3.5" /> : leg.index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{leg.driver_name || "Driver"}</p>
        <p className="truncate text-xs text-muted-foreground">
          Leg {leg.index + 1}: {stopName(from)} → {stopName(to)}
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 text-xs font-medium",
          leg.state === "done" && "text-primary",
          leg.state === "carrying" && "text-amber-700 dark:text-amber-300",
          leg.state === "waiting" && "text-muted-foreground"
        )}
      >
        {LEG_TEXT[leg.state]}
      </span>
    </li>
  );
}

/** The order bar under the map: From, To, Weight, Date and progress, then each driver's leg. */
export function DeliveryBar({ delivery, href }: { delivery: TrackedDelivery; href: string }) {
  return (
    <div className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <ProductThumb url={delivery.image_url} category={delivery.category} className="h-16 w-16 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-medium text-muted-foreground">{delivery.package_number}</span>
              <StageBadge stage={delivery.stage} />
            </div>
            <p className="mt-1 truncate text-lg font-semibold">{delivery.title}</p>
            <p className="truncate text-sm text-muted-foreground">{delivery.stage_label}</p>
          </div>
        </div>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
        >
          Open order <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl bg-muted/50 p-4 sm:grid-cols-6">
        <BarFact
          className="sm:col-span-3"
          icon={<MapPin className="h-3.5 w-3.5" />}
          label="From"
          value={delivery.from_label}
          sub={delivery.seller_name}
        />
        <BarFact
          className="sm:col-span-3"
          icon={<MapPin className="h-3.5 w-3.5" />}
          label="To"
          value={delivery.to_label}
          sub={delivery.buyer_name}
        />
        <BarFact
          className="sm:col-span-2"
          icon={<Weight className="h-3.5 w-3.5" />}
          label="Weight"
          value={delivery.weight_lbs != null ? `${Math.round(delivery.weight_lbs * 10) / 10} lb` : "—"}
          sub={`${delivery.packages} package${delivery.packages === 1 ? "" : "s"}`}
        />
        <BarFact
          className="sm:col-span-2"
          icon={<CalendarDays className="h-3.5 w-3.5" />}
          label={delivery.stage === "delivered" ? "Delivered" : "Date"}
          value={deliveryDay(delivery)}
        />
        <div className="col-span-2 min-w-0">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Package className="h-3.5 w-3.5" />
            Progress
          </dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{delivery.progress}%</dd>
          <dd className="mt-1.5">
            <DeliveryProgress value={delivery.progress} />
          </dd>
        </div>
      </dl>

      {delivery.legs.length > 0 ? (
        <ol className="mt-4 divide-y divide-border" aria-label="Drivers on this route">
          {delivery.legs.map((leg) => (
            <LegRow key={leg.index} leg={leg} from={delivery.stops[leg.index]} to={delivery.stops[leg.index + 1]} />
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** What the map colours mean. */
const LEGEND_MODES = [
  { mode: "land", label: "Road", Icon: Truck },
  { mode: "sea", label: "Sea", Icon: Ship },
  { mode: "air", label: "Air", Icon: Plane },
] as const;

/**
 * What the route map's lines, badges and markers mean. `modes` limits the
 * truck, ship and plane entries to the ones the route uses.
 */
export function MapLegend({ modes }: { modes?: ReadonlyArray<"land" | "sea" | "air"> }) {
  const shown = LEGEND_MODES.filter((m) => !modes || modes.includes(m.mode));
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {shown.map(({ mode, label, Icon }) => (
        <li key={mode} className="flex items-center gap-1.5">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-[5px] border border-[#8b949e] bg-card text-foreground"
            aria-hidden
          >
            <Icon className="h-2.5 w-2.5" />
          </span>
          {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="h-1 w-5 rounded-full bg-[#2ea043]" aria-hidden /> Done
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-1 w-5 rounded-full bg-[#d29922]" aria-hidden /> Carrying it now
      </li>
      <li className="flex items-center gap-1.5">
        <span className="w-5 border-t-2 border-dashed border-[#8b949e]" aria-hidden /> Not started
      </li>
      <li className="flex items-center gap-1.5">
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#238636] text-[9px] font-bold text-white" aria-hidden>
          A
        </span>
        Pick-up
      </li>
      <li className="flex items-center gap-1.5">
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#b7791f] text-white" aria-hidden>
          <Warehouse className="h-2.5 w-2.5" />
        </span>
        Pit-Stop
      </li>
      <li className="flex items-center gap-1.5">
        <span
          className="flex h-4 w-4 items-center justify-center rounded-full bg-[#171a17] text-[9px] font-bold text-white dark:bg-[#e6edf3] dark:text-[#171a17]"
          aria-hidden
        >
          B
        </span>
        Buyer
      </li>
    </ul>
  );
}
