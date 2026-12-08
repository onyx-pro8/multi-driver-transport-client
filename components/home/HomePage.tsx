"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  HandCoins,
  KeyRound,
  Leaf,
  ListChecks,
  Navigation,
  ShieldCheck,
  Snowflake,
  Star,
  Truck,
  Warehouse,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import boxGreens from "@/assets/photos/box-greens.webp";
import boxHands from "@/assets/photos/box-hands.webp";
import buyerDoor from "@/assets/photos/buyer-door.webp";
import buyerKitchen from "@/assets/photos/buyer-kitchen.webp";
import catFruits from "@/assets/photos/cat-fruits.webp";
import catMeals from "@/assets/photos/cat-meals.webp";
import catMeat from "@/assets/photos/cat-meat.webp";
import catPantry from "@/assets/photos/cat-pantry.webp";
import catVegetables from "@/assets/photos/cat-vegetables.webp";
import courierPortrait from "@/assets/photos/courier-box-portrait.webp";
import crateSquare from "@/assets/photos/crate-garden-square.webp";
import driverVan from "@/assets/photos/driver-van.webp";
import handoverCrate from "@/assets/photos/handover-crate.webp";
import marketCrates from "@/assets/photos/market-crates.webp";
import marketStall from "@/assets/photos/market-stall.webp";
import pitstopCounter from "@/assets/photos/pitstop-counter.webp";
import pitstopShopkeeper from "@/assets/photos/pitstop-shopkeeper.webp";
import sellerHarvest from "@/assets/photos/seller-harvest.webp";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { RoutePreview } from "@/components/brand/RoutePreview";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";
import { PUBLIC_LINKS, PublicNav } from "./PublicNav";

const HERO_FACTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Snowflake, title: "Chilled and frozen", text: "Pit-Stop storage" },
  { icon: CalendarClock, title: "Delivery slots", text: "Morning to evening" },
  { icon: Navigation, title: "Live tracking", text: "Every leg on the map" },
];

const CATEGORIES: { image: StaticImageData; title: string; text: string }[] = [
  { image: catVegetables, title: "Vegetables", text: "Greens, roots and garden boxes" },
  { image: catFruits, title: "Fruits", text: "Orchard and market fruit" },
  { image: catMeat, title: "Meat", text: "Kept cold from door to door" },
  { image: catMeals, title: "Meals", text: "Ready meals from local kitchens" },
  { image: catPantry, title: "Pantry and more", text: "Bread, eggs and everyday basics" },
];

const STEPS: { image: StaticImageData; alt: string; title: string; text: string }[] = [
  {
    image: buyerKitchen,
    alt: "A buyer unpacking fresh vegetables in her kitchen",
    title: "Buyer orders",
    text: "From a seller's listing, with a delivery day and a morning, noon or evening slot.",
  },
  {
    image: boxHands,
    alt: "Hands packing a box of fresh vegetables",
    title: "Seller packs it",
    text: "The seller accepts and packs the order. MDTMS finds drivers whose zones connect.",
  },
  {
    image: handoverCrate,
    alt: "One driver handing a crate of produce to the next",
    title: "Drivers relay it",
    text: "Each driver carries one leg and hands over directly, or at a Pit-Stop when they can't meet.",
  },
  {
    image: buyerDoor,
    alt: "A delivery of fresh food arriving at a buyer's door",
    title: "Delivered and rated",
    text: "The buyer receives the order and rates every driver and Pit-Stop on the way.",
  },
];

/** The order timeline a buyer sees on the Track page. */
const TIMELINE: { title: string; text: string; state: "done" | "now" | "next" }[] = [
  { title: "Order confirmed", text: "The seller accepted and packed it", state: "done" },
  { title: "Picked up by Sam", text: "Leg 1, from the seller's door", state: "done" },
  { title: "Kept at a Pit-Stop", text: "Stored chilled until the next driver", state: "done" },
  { title: "Maya is on the way", text: "Leg 2, to the buyer's door", state: "now" },
  { title: "Delivered", text: "The buyer receives it and rates the trip", state: "next" },
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Waypoints,
    title: "Routes across driver zones",
    text: "Drivers mark the zones they cover. MDTMS joins them into one route from the seller to the buyer's door.",
  },
  {
    icon: Warehouse,
    title: "Pit-Stop storage",
    text: "When two drivers can't meet, the package waits in an approved box, chilled or frozen if it needs to be.",
  },
  {
    icon: CalendarClock,
    title: "Delivery slots",
    text: "Buyers pick a day and a slot. Every driver confirms their leg before the trip starts.",
  },
  {
    icon: HandCoins,
    title: "Payment your way",
    text: "Pay to Forwarder, cash on delivery, cash or online. Every payment is recorded.",
  },
  {
    icon: Navigation,
    title: "Track deliveries",
    text: "A map shows every leg, who is carrying it and where the package is now.",
  },
  {
    icon: Star,
    title: "Ratings",
    text: "Buyers and sellers rate each driver and Pit-Stop, so good work gets seen.",
  },
];

const ROLES: { image: StaticImageData; alt: string; role: string; title: string; cta: string; points: string[] }[] = [
  {
    image: sellerHarvest,
    alt: "A smiling grower carrying a crate of fresh eggplant",
    role: "sender",
    title: "Sellers",
    cta: "Join as a seller",
    points: ["List fresh produce, meat and meals", "Accept orders and pack them", "Follow each package to the buyer"],
  },
  {
    image: driverVan,
    alt: "A driver loading boxes into a delivery van",
    role: "driver",
    title: "Drivers",
    cta: "Join as a driver",
    points: ["Set your zones, slots and prices", "Accept the legs that suit you", "Get paid for every leg you carry"],
  },
  {
    image: boxGreens,
    alt: "A delivery box full of fresh greens and fruit",
    role: "receiver",
    title: "Buyers",
    cta: "Join as a buyer",
    points: ["Order with a delivery day and slot", "See your order move on the map", "Rate the drivers and Pit-Stops"],
  },
  {
    image: pitstopShopkeeper,
    alt: "A shopkeeper behind a counter of jars and groceries",
    role: "pitstop",
    title: "Pit-Stop Providers",
    cta: "Join as a Pit-Stop Provider",
    points: ["List your boxes and temperatures", "Check packages in, release by code", "Earn an hourly storage fee"],
  },
];

const PITSTOP_POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Approved boxes", text: "The System Admin checks every box before drivers can use it." },
  { icon: KeyRound, title: "Release codes", text: "Only the next driver on the route can collect the package." },
  { icon: ListChecks, title: "Custody log", text: "Every drop-off, check-in and release is recorded with a time." },
];

const FOOTER_JOIN: { role: string; label: string }[] = [
  { role: "sender", label: "Sellers" },
  { role: "driver", label: "Drivers" },
  { role: "receiver", label: "Buyers" },
  { role: "pitstop", label: "Pit-Stop Providers" },
];

export function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      {/* Hero */}
      <section className="relative overflow-hidden bg-accent">
        <LeafSprig className="pointer-events-none absolute -left-14 top-16 hidden h-48 w-36 -rotate-12 text-primary/15 xl:block" />
        <LeafSprig className="pointer-events-none absolute -right-8 bottom-0 h-48 w-36 rotate-[200deg] text-primary/10" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-10 lg:pb-24 lg:pt-16">
          <div className="animate-fade-in-up">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-primary shadow-card ring-1 ring-primary/15">
              <Leaf className="h-3.5 w-3.5" />
              Freshness at your doorstep
            </p>
            <h1 className="text-balance text-[2.6rem] font-bold leading-[1.04] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              Fresh food. Local sellers. <span className="text-primary">Reliable delivery.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-muted-foreground">
              Sellers list fresh produce, meat and meals. MDTMS relays each order from driver to driver, with Pit-Stops in
              between, so it reaches buyers further away and still arrives fresh.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register">
                <Button size="lg" className="h-12 rounded-xl px-6 text-sm shadow-card-lg">
                  Get started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register?role=sender">
                <Button size="lg" variant="outline" className="h-12 rounded-xl border-primary/25 bg-card px-6 text-sm">
                  Become a seller
                </Button>
              </Link>
            </div>
            <ul className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-primary/15 pt-6">
              {HERO_FACTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="min-w-0">
                  <Icon className="h-5 w-5 text-primary" />
                  <p className="mt-2 text-sm font-semibold leading-tight">{title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          </div>

          <HeroCollage />
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="Fresh food"
            title="What local sellers deliver"
            text="Sellers list what they grow, rear and cook. Drivers keep it moving and chilled Pit-Stops keep it cold."
            align="left"
            action={
              <Link
                href="/register?role=sender"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:opacity-80"
              >
                Sell your food <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-6 lg:grid-cols-5">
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
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="How delivery works"
            title="One order, carried by a relay of drivers"
            text="Each driver covers their own zone. Together they take the order from the seller's door to the buyer's."
          />
          <ol className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ image, alt, title, text }, i) => (
              <li key={title} className="relative">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted shadow-card">
                  <Image
                    src={image}
                    alt={alt}
                    fill
                    placeholder="blur"
                    sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="relative mt-5 flex items-center">
                  <span className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-4 ring-card">
                    {i + 1}
                  </span>
                  {i < STEPS.length - 1 ? (
                    <span
                      className="absolute left-9 right-[-20px] top-1/2 hidden border-t-2 border-dashed border-primary/35 lg:block"
                      aria-hidden
                    />
                  ) : null}
                </div>
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tracking */}
      <section id="tracking" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-20">
          <div>
            <SectionHeading
              eyebrow="Track deliveries"
              title="See every leg, from the seller to the door"
              text="Buyers and sellers follow the order on a live map and a simple timeline, without needing to know how the relay works."
              align="left"
              className="mb-8 lg:mb-8"
            />
            <ol className="space-y-0">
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
          </div>
          <div className="relative">
            <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-primary/10 blur-2xl" aria-hidden />
            <RoutePreview className="relative" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-y border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:py-20">
          <div className="relative min-h-[320px] overflow-hidden rounded-3xl bg-muted shadow-card-lg lg:min-h-[520px] lg:self-stretch">
            <Image
              src={marketStall}
              alt="A market stall stacked with fresh vegetables and fruit"
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 470px, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <p className="text-xl font-semibold leading-snug">Local sellers, further reach</p>
              <p className="mt-1 max-w-xs text-sm text-white/80">
                A relay of drivers takes their food to buyers no single driver could reach.
              </p>
            </div>
          </div>
          <div>
            <SectionHeading
              eyebrow="Built for fresh food"
              title="Everything a relay delivery needs"
              text="From the seller's door to the buyer's, across as many drivers as the trip takes."
              align="left"
              className="mb-8 lg:mb-10"
            />
            <div className="grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="Who it's for"
            title="One platform, four ways to join"
            text="Sign up for the role that fits what you do: sell, drive, buy or store."
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map(({ image, alt, role, title, cta, points }) => (
              <article
                key={title}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-shadow hover:shadow-card-lg"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  <Image
                    src={image}
                    alt={alt}
                    fill
                    placeholder="blur"
                    sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 100vw"
                    className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <ul className="mt-3 flex-1 space-y-2 text-sm text-muted-foreground">
                    {points.map((point) => (
                      <li key={point} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/register?role=${role}`}
                    className="mt-5 text-sm font-semibold text-primary hover:opacity-80"
                  >
                    {cta}
                    <ArrowRight className="ml-1.5 inline h-4 w-4 align-[-3px]" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Pit-Stops */}
      <section id="pit-stops" className="scroll-mt-20 bg-accent">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <SectionHeading
              eyebrow="Pit-Stop storage"
              title="Pit-Stops keep the relay moving"
              text="Shops and storage owners rent out boxes by the hour. Drivers drop packages off and the next driver collects them when their leg starts."
              align="left"
              className="mb-8 lg:mb-8"
            />
            <ul className="space-y-5">
              {PITSTOP_POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-card">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/register?role=pitstop" className="mt-8 inline-block">
              <Button size="lg" className="h-12 rounded-xl px-6 text-sm">
                List your storage <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          <div className="relative lg:pb-36">
            <div className="relative ml-auto aspect-[4/3] overflow-hidden rounded-3xl bg-muted shadow-float lg:w-[88%]">
              <Image
                src={pitstopCounter}
                alt="A shop counter where packages wait for the next driver"
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 470px, 100vw"
                className="object-cover"
              />
            </div>
            <PitStopCard className="relative z-10 -mt-16 sm:mx-auto sm:w-[82%] lg:absolute lg:bottom-0 lg:left-0 lg:mx-0 lg:mt-0 lg:w-[90%] xl:w-[76%]" />
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-charcoal text-white shadow-float">
          <Image
            src={marketCrates}
            alt=""
            fill
            placeholder="blur"
            sizes="(min-width: 1152px) 1104px, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0d100d]/95 via-[#0d100d]/75 to-[#0d100d]/20" aria-hidden />
          <div className="relative max-w-xl px-8 py-14 sm:px-12 sm:py-16">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#6cc76f]">
              <Leaf className="h-3.5 w-3.5" /> Start today
            </p>
            <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">Ready to deliver further?</h2>
            <p className="mt-3 max-w-md text-white/75">
              Create your account, choose your role and set up in a few minutes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register">
                <Button size="lg" className="h-12 rounded-xl px-6 shadow-card-lg">
                  Get started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" className="h-12 rounded-xl bg-white px-6 text-[#171a17] hover:bg-white/90">
                  Sign in
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-charcoal text-white dark:bg-[#090b09]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-6 py-12 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" aria-label="MDTMS home" className="inline-block">
              <BrandWordmark inverted />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              Fresh food from local sellers, relayed from driver to driver and kept safe at Pit-Stops on the way.
            </p>
          </div>
          <FooterColumn title="Explore">
            {PUBLIC_LINKS.map((link) => (
              <FooterLink key={link.href} href={link.href}>
                {link.label}
              </FooterLink>
            ))}
          </FooterColumn>
          <FooterColumn title="Join as">
            {FOOTER_JOIN.map(({ role, label }) => (
              <FooterLink key={role} href={`/register?role=${role}`}>
                {label}
              </FooterLink>
            ))}
          </FooterColumn>
          <FooterColumn title="Account">
            <FooterLink href="/login">Sign in</FooterLink>
            <FooterLink href="/register">Create account</FooterLink>
            <FooterLink href="/forgot-password">Reset password</FooterLink>
          </FooterColumn>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-6 py-5 text-[13px] text-white/50">
            &copy; {new Date().getFullYear()} MDTMS · Multi-Driver Transport Management System
          </p>
        </div>
      </footer>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  text,
  align = "center",
  action,
  className,
}: {
  eyebrow: string;
  title: string;
  text: string;
  align?: "center" | "left";
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-10 lg:mb-12",
        align === "center"
          ? "mx-auto max-w-2xl text-center"
          : "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className={align === "left" ? "max-w-xl" : undefined}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
        <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-[2.15rem] sm:leading-tight">{title}</h2>
        <p
          className={cn(
            "mt-3 leading-relaxed text-muted-foreground",
            align === "center" ? "text-balance" : "[text-wrap:pretty]"
          )}
        >
          {text}
        </p>
      </div>
      {action}
    </div>
  );
}

/** The hero photos: a courier with a fresh box, a garden crate, and two cards from the app. */
function HeroCollage() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] animate-fade-in-up [animation-delay:150ms] lg:max-w-none">
      <div className="relative ml-auto aspect-[4/5] w-[80%] overflow-hidden rounded-[2rem] bg-muted shadow-float">
        <Image
          src={courierPortrait}
          alt="A delivery driver holding a box of fresh vegetables and fruit"
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 1024px) 440px, 80vw"
          className="object-cover"
        />
      </div>
      <div className="absolute bottom-[12%] left-0 aspect-square w-[40%] overflow-hidden rounded-3xl bg-muted shadow-float ring-[6px] ring-card">
        <Image
          src={crateSquare}
          alt="A wooden crate of garden vegetables"
          fill
          placeholder="blur"
          sizes="(min-width: 1024px) 220px, 40vw"
          className="object-cover"
        />
      </div>

      <div className="absolute left-[2%] top-[8%] hidden w-56 rounded-2xl border border-border bg-card p-3 shadow-card-lg sm:block" aria-hidden>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#b7791f] text-white">
            <KeyRound className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Pit-Stop hand-over</p>
            <p className="truncate text-xs text-muted-foreground">Released to Maya by code</p>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-6 right-[4%] w-60 rounded-2xl border border-border bg-card p-3.5 shadow-card-lg" aria-hidden>
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[11px] text-muted-foreground">PKG-00128</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:text-sky-300">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> On the way
          </span>
        </div>
        <p className="mt-1 truncate text-sm font-semibold">Garden vegetables, 3 boxes</p>
        <div className="mt-2.5 flex items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-[55%] rounded-full bg-primary" />
          </div>
          <span className="text-[11px] font-semibold tabular-nums">55%</span>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Truck className="h-3.5 w-3.5 text-amber-500" /> Maya · leg 2 of 2
        </p>
      </div>
    </div>
  );
}

/** A small sprig of leaves for the hero background. */
function LeafSprig({ className }: { className?: string }) {
  const leaves: { x: number; y: number; angle: number }[] = [
    { x: 60, y: 138, angle: -38 },
    { x: 60, y: 120, angle: -142 },
    { x: 62, y: 98, angle: -34 },
    { x: 63, y: 80, angle: -146 },
    { x: 66, y: 58, angle: -30 },
    { x: 69, y: 40, angle: -150 },
    { x: 74, y: 20, angle: -60 },
  ];
  return (
    <svg viewBox="0 0 120 160" className={className} fill="currentColor" aria-hidden>
      <path d="M58 158 C 57 112, 62 62, 78 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      {leaves.map(({ x, y, angle }) => (
        <path
          key={`${x}-${y}`}
          d="M0 0 C 9 -11, 29 -12, 40 0 C 29 12, 9 11, 0 0 Z"
          transform={`translate(${x} ${y}) rotate(${angle})`}
        />
      ))}
    </svg>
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

function PitStopCard({ className }: { className?: string }) {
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

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-white/60">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className = "transition-colors hover:text-white";
  return (
    <li>
      {href.startsWith("#") ? (
        <a href={href} className={className}>
          {children}
        </a>
      ) : (
        <Link href={href} className={className}>
          {children}
        </Link>
      )}
    </li>
  );
}
