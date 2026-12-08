"use client";

import { Apple, Beef, Carrot, Package, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { productImageSrc } from "@/lib/mdtmsApi";
import { PRODUCT_STATUS_LABELS } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { ProductCategory, ProductStatus } from "@/types/mdtms";

const STATUS_TONE: Record<ProductStatus, StatusTone> = {
  draft: "neutral",
  published: "success",
  paused: "waiting",
  sold_out: "danger",
};

export function ProductStatusPill({ status }: { status: ProductStatus }) {
  return (
    <StatusPill tone={STATUS_TONE[status]} dot>
      {PRODUCT_STATUS_LABELS[status]}
    </StatusPill>
  );
}

export const CATEGORY_ICON: Record<ProductCategory, LucideIcon> = {
  vegetables: Carrot,
  fruits: Apple,
  meat: Beef,
  meals: UtensilsCrossed,
  miscellaneous: Package,
};

/** Cover photo, or the category icon on a soft green tile when there is none. */
export function ProductCover({
  url,
  category,
  alt,
  className,
}: {
  url: string | null | undefined;
  category: ProductCategory;
  alt: string;
  className?: string;
}) {
  const src = productImageSrc(url);
  const Icon = CATEGORY_ICON[category];
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos come from the API, not the Next image pipeline
      <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} loading="lazy" />
    );
  }
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
        className,
      )}
      aria-hidden
    >
      <Icon className="h-10 w-10" />
    </div>
  );
}
