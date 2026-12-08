import Image from "next/image";
import { Truck } from "lucide-react";
import catVegetables from "@/assets/photos/cat-vegetables.webp";
import { cn } from "@/lib/utils";

/**
 * A small card from the Track page: one package, where it is and how far it has come.
 * Used as decoration over photos, so it is hidden from screen readers.
 */
export function TrackingChip({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-card-lg", className)} aria-hidden>
      <div className="flex items-center gap-3">
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-muted">
          <Image src={catVegetables} alt="" fill sizes="40px" className="object-cover" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] text-muted-foreground">PKG-00128</p>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> On the way
            </span>
          </div>
          <p className="truncate text-sm font-semibold">Garden vegetables</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[55%] rounded-full bg-primary" />
        </div>
        <span className="text-[11px] font-semibold tabular-nums">55%</span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Truck className="h-3.5 w-3.5 text-amber-500" /> Maya · leg 2 of 2
      </p>
    </div>
  );
}
