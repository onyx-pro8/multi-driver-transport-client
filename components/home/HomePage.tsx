"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  KeyRound,
  ListChecks,
  Navigation,
  PackageCheck,
  Route,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Star,
  Store,
  Truck,
  Warehouse,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { RoutePreview } from "@/components/brand/RoutePreview";
import { TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";
import { PUBLIC_LINKS, PublicNav } from "./PublicNav";

const HERO_FACTS: { icon: LucideIcon; label: string }[] = [
  { icon: Snowflake, label: "Chilled and frozen Pit-Stops" },
  { icon: CalendarClock, label: "Morning, noon and evening slots" },
  { icon: Star, label: "Ratings after every delivery" },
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
    text: "When two drivers can't meet, the package waits in an approved box. Chilled and frozen boxes keep fresh goods cold.",
  },
  {
    icon: Navigation,
    title: "Track deliveries",
    text: "A map shows every leg, who is carrying it, where the package is now and how far it has come.",
  },
  {
    icon: CalendarClock,
    title: "Delivery slots",
    text: "Buyers pick a day and a slot: morning, noon, evening or anytime. Every driver confirms before the trip starts.",
  },
  {
    icon: HandCoins,
    title: "Payment your way",
    text: "Pay to Forwarder, cash on delivery, cash or online. Drivers carry the money when needed, and every payment is recorded.",
  },
  {
    icon: Star,
    title: "Ratings",
    text: "After delivery, buyers and sellers rate each driver and Pit-Stop, so good work gets seen.",
  },
];

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShoppingBag, title: "Buyer orders", text: "From a seller's listing, with a delivery day and time slot." },
  { icon: Route, title: "Route found", text: "The seller accepts. MDTMS finds drivers whose zones connect." },
  { icon: CheckCircle2, title: "Drivers confirm", text: "Each driver accepts one leg. A Pit-Stop is booked for hand-overs." },
  { icon: Truck, title: "Relay on the road", text: "Drivers hand over directly or at the Pit-Stop. Everyone sees it move." },
  { icon: PackageCheck, title: "Delivered and rated", text: "The buyer receives it and rates the drivers and Pit-Stops." },
];

const ROLES: { icon: LucideIcon; title: string; points: string[] }[] = [
  {
    icon: Truck,
    title: "Drivers",
    points: ["Set your zones, time slots and prices", "Accept the legs that suit you", "Get paid for every leg you carry"],
  },
  {
    icon: Store,
    title: "Sellers",
    points: ["List fresh produce, meat and meals", "Accept orders and get packages ready", "Follow each package to the buyer"],
  },
  {
    icon: ShoppingBag,
    title: "Buyers",
    points: ["Order with a delivery day and slot", "See where your order is on the map", "Rate the drivers and Pit-Stops"],
  },
  {
    icon: Warehouse,
    title: "Pit-Stop Providers",
    points: ["List your boxes, sizes and temperatures", "Check packages in and release them by code", "Earn an hourly storage fee"],
  },
];

const PITSTOP_POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Approved boxes", text: "The System Admin checks every box before drivers can use it." },
  { icon: KeyRound, title: "Release codes", text: "Only the next driver on the route can collect the package." },
  { icon: ListChecks, title: "Custody log", text: "Every drop-off, check-in and release is recorded with a time." },
];

export function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="hero-dot-map pointer-events-none absolute inset-0 opacity-80" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <div className="animate-fade-in-up">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent px-3.5 py-1.5 text-xs font-semibold text-primary">
              <Waypoints className="h-3.5 w-3.5" />
              Multi-Driver Transport Management
            </p>
            <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Local deliveries, relayed{" "}
              <span className="text-gradient-brand">from driver to driver.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
              MDTMS links drivers who each cover their own zone into one route. They hand the package over directly or at a
              Pit-Stop, so sellers reach buyers further away and everyone can see where it is.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register">
                <Button size="lg" className="h-12 rounded-xl px-6 text-sm shadow-card-lg">
                  Get started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="h-12 rounded-xl bg-card px-6 text-sm">
                  Sign in
                </Button>
              </Link>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground">
              {HERO_FACTS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative animate-fade-in-up [animation-delay:150ms]">
            <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-primary/10 blur-2xl" aria-hidden />
            <RoutePreview className="relative" />
            <div className="absolute -top-6 left-6 hidden w-60 rounded-2xl border border-border bg-card p-3.5 shadow-card-lg sm:block">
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
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-t border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            title="Everything a relay delivery needs"
            text="From the seller's door to the buyer's, across as many drivers as the trip takes."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-6 shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading title="How it works" text="Five steps from order to doorstep." />
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative px-2 text-center">
                {i < STEPS.length - 1 ? (
                  <div
                    className="absolute left-[calc(50%+40px)] right-[-36px] top-[34px] hidden border-t-2 border-dashed border-primary/35 lg:block"
                    aria-hidden
                  />
                ) : null}
                <div className="relative mx-auto mb-4 flex h-[68px] w-[68px] items-center justify-center rounded-full border border-border bg-card shadow-card">
                  <Icon className="h-6 w-6 text-primary" />
                  <span className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground shadow-sm">
                    {i + 1}
                  </span>
                </div>
                <h3 className="text-[15px] font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading title="One platform, four roles" text="Sign in once and use the role that fits what you do today." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map(({ icon: Icon, title, points }) => (
              <div key={title} className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <ul className="mt-3 flex-1 space-y-2 text-sm text-muted-foreground">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/register"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:opacity-80"
                >
                  Join as {title === "Pit-Stop Providers" ? "a Pit-Stop Provider" : `a ${title.slice(0, -1)}`}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pit-Stops */}
      <section id="pit-stops" className="scroll-mt-20 border-y border-border bg-muted/40">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:py-20">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Pit-Stops keep the relay moving</h2>
            <p className="mt-3 max-w-md text-muted-foreground">
              Shops and storage owners rent out boxes by the hour. Drivers drop packages off and the next driver collects them
              when their leg starts.
            </p>
            <ul className="mt-8 space-y-5">
              {PITSTOP_POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <PitStopCard />
        </div>
      </section>

      {/* Call to action */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <div className="dark relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0d100d] px-8 py-16 text-center text-white sm:px-14">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:22px_22px]"
            aria-hidden
          />
          <div className="pointer-events-none absolute -left-20 -top-24 h-80 w-80 rounded-full bg-[#238636]/35 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-[#2ea043]/20 blur-3xl" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Ready to deliver further?</h2>
            <p className="mx-auto mt-3 max-w-md text-white/70">
              Create your account, choose your role and set up in a few minutes.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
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

      <footer className="border-t border-border/70 bg-muted/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Link href="/" aria-label="MDTMS home">
              <BrandWordmark />
            </Link>
            <p className="mt-2 text-[13px] text-muted-foreground">
              &copy; {new Date().getFullYear()} MDTMS · Multi-Driver Transport Management System
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted-foreground">
            {PUBLIC_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="transition-colors hover:text-foreground">
                {link.label}
              </a>
            ))}
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function SectionHeading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto mb-12 max-w-xl text-center">
      <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
      <p className="mt-3 text-muted-foreground">{text}</p>
    </div>
  );
}

/** A booked Pit-Stop box as the provider sees it. */
const PITSTOP_ROWS: { pkg: string; item: string; line: string; pill: string; tone: StatusTone; border: string }[] = [
  { pkg: "PKG-00128", item: "Heirloom tomatoes", line: "Box B2 · Sam → Maya", pill: "Stored", tone: "success", border: "border-l-brand-500" },
  { pkg: "PKG-00131", item: "Lamb shoulder", line: "Expected 2:30 PM · Lee → Ana", pill: "Booked", tone: "neutral", border: "border-l-border" },
  { pkg: "PKG-00117", item: "Farm eggs", line: "Collected by Ana with her code", pill: "Released", tone: "done", border: "border-l-charcoal dark:border-l-white/60" },
];

function PitStopCard() {
  return (
    <div className="relative" aria-hidden>
      <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-primary/10 blur-2xl" />
      <div className="relative space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#b7791f] text-white">
              <Warehouse className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Corner Box</p>
              <p className="text-xs text-muted-foreground">Pit-Stop · 3 boxes · $3.00 per hour</p>
            </div>
          </div>
          <TemperatureBadge temperature="chilled" />
        </div>
        {PITSTOP_ROWS.map((row) => (
          <div
            key={row.pkg}
            className={cn("flex items-center justify-between gap-3 rounded-xl border border-l-4 border-border px-4 py-3", row.border)}
          >
            <div className="min-w-0">
              <p className="truncate text-sm">
                <span className="font-mono text-xs text-muted-foreground">{row.pkg}</span>{" "}
                <span className="font-semibold">{row.item}</span>
              </p>
              <p className="truncate text-xs text-muted-foreground">{row.line}</p>
            </div>
            <StatusPill tone={row.tone} dot>
              {row.pill}
            </StatusPill>
          </div>
        ))}
      </div>
    </div>
  );
}
