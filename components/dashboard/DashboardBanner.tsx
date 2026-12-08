"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Leaf, Plus } from "lucide-react";
import courierAtDoor from "@/assets/photos/courier-at-door.webp";
import courierTrolley from "@/assets/photos/courier-trolley.webp";
import highwayAerial from "@/assets/photos/highway-aerial.webp";
import pitstopShelf from "@/assets/photos/pitstop-shelf.webp";
import sellerDispatch from "@/assets/photos/seller-dispatch.webp";
import { ProductCover, ProductStatusPill } from "@/components/products/productUi";
import { listMyProducts } from "@/lib/mdtmsApi";
import { cn } from "@/lib/utils";
import { priceLabel, quantityLabel } from "@/lib/mdtmsLabels";
import type { UserRole } from "@/types/auth";
import type { Product } from "@/types/mdtms";

interface BannerCopy {
  photo: StaticImageData;
  /** Where the subject sits in the photo, so it stays in view on the right. */
  focus: string;
  role: string;
  title: string;
  text: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}

const BANNERS: Record<UserRole, BannerCopy> = {
  sender: {
    photo: sellerDispatch,
    focus: "object-[50%_30%]",
    role: "Seller",
    title: "Sell fresh, deliver further",
    text: "List what you grow, cook or rear. MDTMS finds the drivers to take each order to the buyer's door.",
    primary: { label: "Add a listing", href: "/listings/new" },
    secondary: { label: "Review orders", href: "/orders" },
  },
  receiver: {
    photo: courierAtDoor,
    focus: "object-[50%_40%]",
    role: "Buyer",
    title: "Fresh food, on its way to you",
    text: "Follow every order on the map, see who is carrying it and rate the drivers who bring it.",
    primary: { label: "Track deliveries", href: "/track" },
    secondary: { label: "My purchases", href: "/purchases" },
  },
  driver: {
    photo: courierTrolley,
    focus: "object-[50%_45%]",
    role: "Driver",
    title: "Drive your zone, earn on every leg",
    text: "Answer delivery requests, confirm your legs and keep your zones and time slots up to date.",
    primary: { label: "Delivery requests", href: "/inbox" },
    secondary: { label: "Driver zones", href: "/driver-zones" },
  },
  pitstop: {
    photo: pitstopShelf,
    focus: "object-[50%_60%]",
    role: "Pit-Stop Provider",
    title: "Your boxes keep the relay moving",
    text: "Check packages in, release them to the next driver by code and earn an hourly storage fee.",
    primary: { label: "Packages", href: "/pitstop/packages" },
    secondary: { label: "My storage", href: "/pitstop" },
  },
  admin: {
    photo: highwayAerial,
    focus: "object-[50%_50%]",
    role: "System Admin",
    title: "Everything moving across MDTMS",
    text: "Approve Pit-Stop boxes, set prices for quote requests and keep an eye on every order.",
    primary: { label: "All orders", href: "/admin/orders" },
    secondary: { label: "Pit-Stop storage", href: "/admin/pitstops" },
  },
};

/** The top of each dashboard: a photo for the role, what it is for and the two main actions. */
export function WelcomeBanner({ role }: { role: UserRole }) {
  const copy = BANNERS[role];
  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#0f2a16] text-white shadow-card">
      {/* A strip on top on phones; the right-hand part of the banner from sm up, faded into the green. */}
      <div className="relative h-36 sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-[58%]">
        <Image
          src={copy.photo}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 1024px) 40vw, (min-width: 640px) 58vw, 100vw"
          className={`object-cover ${copy.focus}`}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0f2a16] via-[#0f2a16]/10 to-transparent sm:bg-gradient-to-r sm:via-[#0f2a16]/25 sm:via-20% sm:to-45%"
          aria-hidden
        />
      </div>
      <div className="relative flex min-h-[176px] max-w-xl flex-col justify-center px-6 pb-6 pt-1 sm:max-w-[60%] sm:p-8">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8fd88f]">
          <Leaf className="h-3.5 w-3.5" /> {copy.role}
        </p>
        <h2 className="mt-2 text-balance text-2xl font-bold tracking-tight sm:text-[1.7rem]">{copy.title}</h2>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-white/75">{copy.text}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link
            href={copy.primary.href}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#171a17] transition-colors hover:bg-white/90"
          >
            {copy.primary.label} <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={copy.secondary.href}
            className="inline-flex h-10 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
          >
            {copy.secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** The seller's newest listings as photo cards, with a card to add another. */
export function ListingStrip() {
  const [items, setItems] = useState<Product[] | null>(null);

  useEffect(() => {
    let alive = true;
    listMyProducts()
      .then((res) => alive && setItems(res.items))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, []);

  if (items === null) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading your listings">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={cn("h-60 animate-pulse rounded-xl bg-muted", i === 2 && "hidden md:block", i === 3 && "hidden xl:block")}
          />
        ))}
      </div>
    );
  }

  // Two listings and the add card fit each row until xl, which has room for a third listing.
  const empty = items.length === 0;
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {items.slice(0, 3).map((p, i) => (
        <li key={p.id} className={cn("min-w-0", i === 2 && "hidden xl:block")}>
          <Link
            href={`/listings/${p.id}`}
            className="group block overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-card-lg"
          >
            <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
              <ProductCover
                url={p.image_url}
                category={p.category}
                alt=""
                sizes="(min-width: 1024px) 240px, 45vw"
                fallbackLabel
                className="transition-transform duration-500 motion-safe:group-hover:scale-105"
              />
            </span>
            <span className="block space-y-1 p-3">
              <span className="block truncate text-sm font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{priceLabel(p.price, p.unit)}</span> ·{" "}
                {quantityLabel(p.stock_qty, p.unit)} left
              </span>
              <span className="block pt-0.5">
                <ProductStatusPill status={p.status} />
              </span>
            </span>
          </Link>
        </li>
      ))}
      <li className={cn("min-w-0", empty ? "col-span-full" : "col-span-2 md:col-span-1")}>
        <Link
          href="/listings/new"
          className={cn(
            "flex h-full items-center gap-3 rounded-xl border-2 border-dashed border-primary/30 bg-accent/50 p-4 text-sm font-semibold text-primary transition-colors hover:border-primary/60 hover:bg-accent",
            empty ? "min-h-[96px] justify-center" : "md:min-h-[180px] md:flex-col md:justify-center md:text-center"
          )}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Plus className="h-5 w-5" />
          </span>
          <span className="space-y-0.5">
            <span className="block">{empty ? "Add your first listing" : "Add a listing"}</span>
            <span className="block text-xs font-normal text-muted-foreground">
              {empty ? "Add a photo, price and stock, then put it on sale." : "Photo, price and stock"}
            </span>
          </span>
        </Link>
      </li>
    </ul>
  );
}
