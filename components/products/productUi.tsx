"use client";

import Image, { type StaticImageData } from "next/image";
import { Apple, Beef, Carrot, Package, UtensilsCrossed, type LucideIcon } from "lucide-react";
import catFruits from "@/assets/photos/cat-fruits.webp";
import catMeals from "@/assets/photos/cat-meals.webp";
import catMeat from "@/assets/photos/cat-meat.webp";
import catPantry from "@/assets/photos/cat-pantry.webp";
import catVegetables from "@/assets/photos/cat-vegetables.webp";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { productImageSrc } from "@/lib/mdtmsApi";
import { CATEGORY_LABELS, PRODUCT_STATUS_LABELS } from "@/lib/mdtmsLabels";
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

/**
 * A small square photo for list rows: the cover, else the category's photo,
 * else a package icon for orders that did not come from a listing.
 */
export function ProductThumb({
  url,
  category,
  className,
}: {
  url: string | null | undefined;
  category: ProductCategory | null | undefined;
  className?: string;
}) {
  return (
    <span className={cn("relative block h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-muted", className)} aria-hidden>
      {url || category ? (
        <ProductCover url={url} category={category ?? "miscellaneous"} alt="" sizes="96px" />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-accent text-primary">
          <Package className="h-1/2 w-1/2" />
        </span>
      )}
    </span>
  );
}

/** A stock photo for each category, shown until the seller adds their own. */
export const CATEGORY_PHOTO: Record<ProductCategory, StaticImageData> = {
  vegetables: catVegetables,
  fruits: catFruits,
  meat: catMeat,
  meals: catMeals,
  miscellaneous: catPantry,
};

/**
 * The seller's cover photo, or the category's stock photo when there is none.
 * Large covers set `fallbackLabel` so a stock photo is never taken for the seller's own.
 */
export function ProductCover({
  url,
  category,
  alt,
  className,
  sizes = "160px",
  fallbackLabel = false,
}: {
  url: string | null | undefined;
  category: ProductCategory;
  alt: string;
  className?: string;
  /** How wide the cover is drawn, for the stock photo's srcset. */
  sizes?: string;
  fallbackLabel?: boolean;
}) {
  const src = productImageSrc(url);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos come from the API, not the Next image pipeline
      <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} loading="lazy" />
    );
  }
  // Orders type the category as a plain string, so an unknown one falls back to the pantry photo.
  const known: ProductCategory = CATEGORY_PHOTO[category] ? category : "miscellaneous";
  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-muted", className)}>
      <Image
        src={CATEGORY_PHOTO[known]}
        alt={alt ? `${CATEGORY_LABELS[known]} category photo` : ""}
        fill
        sizes={sizes}
        placeholder="blur"
        className="object-cover"
      />
      {fallbackLabel ? (
        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          Category photo
        </span>
      ) : null}
    </div>
  );
}
