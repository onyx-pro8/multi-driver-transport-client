import Image, { type StaticImageData } from "next/image";
import { Check, Truck, Warehouse } from "lucide-react";
import catFruits from "@/assets/photos/cat-fruits.webp";
import catMeals from "@/assets/photos/cat-meals.webp";
import catMeat from "@/assets/photos/cat-meat.webp";
import catPantry from "@/assets/photos/cat-pantry.webp";
import catVegetables from "@/assets/photos/cat-vegetables.webp";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";

/** The product categories sellers list, with the photo each falls back to. */
export const CATEGORIES: { image: StaticImageData; title: string; text: string }[] = [
  { image: catVegetables, title: "Vegetables", text: "Greens, roots and garden boxes" },
  { image: catFruits, title: "Fruits", text: "Orchard and market fruit" },
  { image: catMeat, title: "Meat", text: "Kept cold from door to door" },
  { image: catMeals, title: "Meals", text: "Ready meals from local kitchens" },
  { image: catPantry, title: "Pantry and more", text: "Bread, eggs and everyday basics" },
];

/** The five categories as photo tiles; the first two are wider on tablets. */
export function CategoryTiles({ className }: { className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-4 sm:grid-cols-6 lg:grid-cols-5", className)}>
      {CATEGORIES.map(({ image, title, text }, i) => (
        <li
          key={title}
          className={cn(
            "group relative h-52 overflow-hidden rounded-2xl bg-muted shadow-card sm:h-60 lg:col-span-1 lg:h-72",
            i === 0 ? "col-span-2 sm:col-span-3" : i === 1 ? "sm:col-span-3" : "sm:col-span-2"
          )}
        >
          <Image
            src={image}
            alt=""
            fill
            placeholder="blur"
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <p className="text-lg font-semibold leading-tight">{title}</p>
            <p className="mt-1 text-xs text-white/80">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The order timeline a buyer sees on the Track page. */
const TIMELINE: { title: string; text: string; state: "done" | "now" | "next" }[] = [
  { title: "Order confirmed", text: "The seller accepted and packed it", state: "done" },
  { title: "Picked up by Sam", text: "Leg 1, from the seller's door", state: "done" },
  { title: "Kept at a Pit-Stop", text: "Stored chilled until the next driver", state: "done" },
  { title: "Maya is on the way", text: "Leg 2, to the buyer's door", state: "now" },
  { title: "Delivered", text: "The buyer receives it and rates the trip", state: "next" },
];

export function TrackingTimeline({ className }: { className?: string }) {
  return (
    <ol className={cn("space-y-0", className)}>
      {TIMELINE.map(({ title, text, state }, i) => (
        <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
          {i < TIMELINE.length - 1 ? (
            <span
              className={cn(
                "absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5",
                state === "done" ? "bg-primary" : "bg-border"
              )}
              aria-hidden
            />
          ) : null}
          <span
            className={cn(
              "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
              state === "done" && "bg-primary text-primary-foreground",
              state === "now" && "bg-amber-500 text-white ring-4 ring-amber-500/20",
              state === "next" && "border-2 border-border bg-card text-muted-foreground"
            )}
          >
            {state === "done" ? <Check className="h-4 w-4" /> : state === "now" ? <Truck className="h-4 w-4" /> : i + 1}
          </span>
          <div className="min-w-0 pt-1">
            <p className={cn("text-sm font-semibold", state === "next" && "text-muted-foreground")}>
              {title}
              {state === "now" ? (
                <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Now
                </span>
              ) : null}
            </p>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A booked Pit-Stop box as the provider sees it. */
const PITSTOP_ROWS: {
  pkg: string;
  item: string;
  image: StaticImageData;
  line: string;
  pill: string;
  tone: StatusTone;
}[] = [
  { pkg: "PKG-00128", item: "Garden vegetables", image: catVegetables, line: "Box B2 · Sam → Maya", pill: "Stored", tone: "success" },
  { pkg: "PKG-00131", item: "Lamb shoulder", image: catMeat, line: "Expected 2:30 PM · Lee → Ana", pill: "Booked", tone: "neutral" },
  { pkg: "PKG-00117", item: "Bread and eggs", image: catPantry, line: "Collected by Ana with her code", pill: "Released", tone: "done" },
];

export function PitStopCard({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-2.5 rounded-2xl border border-border bg-card p-4 shadow-float", className)} aria-hidden>
      <div className="flex items-center justify-between gap-3 pb-1">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#b7791f] text-white">
            <Warehouse className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">Corner Box</p>
            <p className="truncate text-xs text-muted-foreground">3 boxes · $3.00 per hour</p>
          </div>
        </div>
        <TemperatureBadge temperature="chilled" />
      </div>
      {PITSTOP_ROWS.map((row) => (
        <div key={row.pkg} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-muted">
            <Image src={row.image} alt="" fill sizes="40px" className="object-cover" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold">{row.item}</p>
              <StatusPill tone={row.tone} dot>
                {row.pill}
              </StatusPill>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              <span className="hidden font-mono text-[11px] sm:inline">{row.pkg} · </span>
              {row.line}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
