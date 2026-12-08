import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleCheck,
  Clock,
  DollarSign,
  FilePen,
  Inbox,
  Info,
  ListChecks,
  MessageSquareReply,
  Package,
  PackageCheck,
  PackageOpen,
  Route,
  Shapes,
  ShoppingBasket,
  Star,
  Truck,
  UserX,
  Users,
  Wallet,
  Warehouse,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { BookingPill, toneBorder } from "@/components/pitstop/bookingUi";
import { ProductThumb } from "@/components/products/productUi";
import { DeliveryProgress, StageBadge } from "@/components/track/deliveryUi";
import { Card } from "@/components/ui/card";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { money } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { DashOrderRow, DashPipelineStep, DashTask, DashTile, TrackedDelivery } from "@/types/dashboard";
import type { PitstopBooking } from "@/types/pitstopBooking";

const TILE_ICONS: Record<string, LucideIcon> = {
  new: Inbox,
  moving: Truck,
  delivered: PackageCheck,
  received: Wallet,
  listings: ShoppingBasket,
  running: Package,
  spent: Wallet,
  requests: MessageSquareReply,
  jobs: CalendarClock,
  earned: Wallet,
  rating: Star,
  held: Warehouse,
  incoming: Truck,
  boxes: Boxes,
  users: Users,
  fees: DollarSign,
};

const TASK_ICONS: Record<string, LucideIcon> = {
  accept: Inbox,
  route: Route,
  choose: ListChecks,
  pack: Package,
  pickup: Truck,
  paid: Banknote,
  rate: Star,
  stock: ShoppingBasket,
  collect: PackageOpen,
  today: CalendarClock,
  waiting: Clock,
  requests: MessageSquareReply,
  transfers: Warehouse,
  zones: Shapes,
  checkin: PackageCheck,
  problems: AlertTriangle,
  incoming: Truck,
  drafts: FilePen,
  fix: Wrench,
  approval: Clock,
  pitstops: Warehouse,
  stuck: AlertTriangle,
  ratings: Star,
  suspended: UserX,
};

export function tileValue(tile: DashTile): string {
  if (tile.value == null) return "—";
  if (tile.format === "money") return money(tile.value);
  if (tile.format === "rating") return tile.value.toFixed(1);
  return tile.value.toLocaleString();
}

/** One headline figure. The whole tile opens the page behind the number. */
export function DashStat({ tile }: { tile: DashTile }) {
  const Icon = TILE_ICONS[tile.key] ?? Package;
  const body = (
    <>
      <div className="flex min-h-10 items-start justify-between gap-3">
        <p className="text-sm font-medium leading-5 text-muted-foreground">{tile.label}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-2 flex items-baseline gap-1.5 text-[28px] font-bold leading-none tracking-tight tabular-nums">
        {tileValue(tile)}
        {tile.format === "rating" && tile.value != null ? (
          <Star className="h-4 w-4 self-center fill-amber-400 text-amber-400" aria-label="stars" />
        ) : null}
      </p>
      <p className="mt-2 truncate text-xs text-muted-foreground" title={tile.hint}>
        {tile.hint}
      </p>
    </>
  );
  const className =
    "block rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-card transition-colors";
  return tile.href ? (
    <Link href={tile.href} className={cn(className, "hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function SectionCard({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: { label: string; href: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action ? (
          <Link href={action.href} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline">
            {action.label} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

const TASK_TONE: Record<DashTask["tone"], string> = {
  action: "bg-primary text-primary-foreground",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  info: "bg-muted text-muted-foreground",
};

/** What needs the person now, most urgent first, each opening the right page. */
export function TaskList({ tasks }: { tasks: DashTask[] }) {
  if (tasks.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-accent/60 p-4 text-sm">
        <CircleCheck className="h-5 w-5 shrink-0 text-primary" />
        <span>Nothing needs you right now.</span>
      </div>
    );
  }
  return (
    <ul className="-mx-2 space-y-1">
      {tasks.map((task) => {
        const Icon = TASK_ICONS[task.key] ?? (task.tone === "warning" ? AlertTriangle : task.tone === "info" ? Info : CheckCircle2);
        return (
          <li key={`${task.key}-${task.title}`}>
            <Link
              href={task.href}
              className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", TASK_TONE[task.tone])}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{task.title}</span>
                <span className="line-clamp-2 block text-xs text-muted-foreground">{task.detail}</span>
              </span>
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">{task.count}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The first few deliveries still on their way, each opening on the Track map. */
export function DeliveryMiniList({ items, emptyText }: { items: TrackedDelivery[] | null; emptyText: string }) {
  if (items === null) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <Truck className="h-5 w-5 shrink-0" />
        {emptyText}
      </div>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {items.map((d) => (
        <li key={d.order_id}>
          <Link
            href={`/track?order=${d.order_id}`}
            className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-xl px-2 py-3 transition-colors hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_160px_auto]"
          >
            <span className="flex min-w-0 items-center gap-3">
              <ProductThumb url={d.image_url} category={d.category} />
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{d.package_number}</span>
                  <span className="truncate text-sm font-semibold">{d.title}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{d.stage_label}</span>
              </span>
            </span>
            <span className="order-last col-span-2 flex items-center gap-2 sm:order-none sm:col-span-1">
              <DeliveryProgress value={d.progress} />
              <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums">{d.progress}%</span>
            </span>
            <StageBadge stage={d.stage} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Latest orders: item, the other party, status, amount and day. */
export function RecentOrderList({ rows, whoLabel }: { rows: DashOrderRow[]; whoLabel: string }) {
  if (rows.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <Package className="h-5 w-5 shrink-0" />
        No orders yet.
      </div>
    );
  }
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-5 pb-2 font-medium">Order</th>
            <th className="px-3 pb-2 font-medium">{whoLabel}</th>
            <th className="px-3 pb-2 font-medium">Status</th>
            <th className="px-3 pb-2 text-right font-medium">Amount</th>
            <th className="px-5 pb-2 text-right font-medium">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => {
            const pill = trackingStatusPill(row.tracking_status);
            return (
              <tr key={row.order_id} className="transition-colors hover:bg-muted/50">
                <td className="max-w-[260px] px-5 py-2.5">
                  <div className="flex items-center gap-3">
                    <ProductThumb url={row.image_url} category={row.category} className="h-10 w-10" />
                    <div className="min-w-0">
                      <Link href={row.href} className="block truncate font-medium hover:text-primary">
                        {row.title}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        #{row.order_id}
                        {row.shipping_method === "pickup" ? " · Pick-up" : ""}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="max-w-[160px] truncate px-3 py-3">{row.who}</td>
                <td className="px-3 py-3">
                  <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{money(row.amount)}</td>
                <td className="whitespace-nowrap px-5 py-3 text-right text-muted-foreground">{shortDay(row.date)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Packages at, or coming to, the provider's boxes. */
export function PackageList({ items }: { items: PitstopBooking[] }) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <Warehouse className="h-5 w-5 shrink-0" />
        No packages at your boxes or on their way.
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {items.map((b) => (
        <li key={b.id}>
          <Link
            href="/pitstop/packages"
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-l-4 border-border bg-card px-4 py-3 transition-colors hover:bg-muted/50",
              toneBorder(b.tone)
            )}
          >
            <ProductThumb url={b.order.image_url} category={b.order.category} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{b.package_number}</span>
                <span className="truncate text-sm font-semibold">{b.order.product_name ?? "Package"}</span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {b.storage.name}
                {b.compartment ? ` · ${b.compartment}` : ""} · {b.from_driver.name} → {b.to_driver.name}
              </span>
            </span>
            <BookingPill booking={b} provider />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Where every order is, from new to delivered. Each step opens that list. */
export function Pipeline({ steps }: { steps: DashPipelineStep[] }) {
  const total = steps.reduce((sum, s) => sum + s.count, 0);
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {steps.map((step, i) => (
        <li key={step.key}>
          <Link
            href={step.href}
            className="block h-full rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{i + 1}</span>
              <span className="truncate">{step.label}</span>
            </span>
            <span className="mt-2 block text-2xl font-bold tabular-nums">{step.count}</span>
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span
                className={cn("block h-full rounded-full", step.key === "closed" ? "bg-muted-foreground/50" : "bg-primary")}
                style={{ width: `${total ? Math.round((step.count / total) * 100) : 0}%` }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export interface Shortcut {
  label: string;
  hint: string;
  href: string;
  icon: LucideIcon;
}

export function Shortcuts({ items }: { items: Shortcut[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((s) => (
        <li key={s.href}>
          <Link
            href={s.href}
            className="group flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
              <s.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{s.label}</span>
              <span className="block truncate text-xs text-muted-foreground">{s.hint}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
