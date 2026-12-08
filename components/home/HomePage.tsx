import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  KeyRound,
  Leaf,
  ListChecks,
  Navigation,
  ShieldCheck,
  Snowflake,
  Star,
  Warehouse,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import courierAtDoor from "@/assets/photos/courier-at-door.webp";
import courierTrolley from "@/assets/photos/courier-trolley.webp";
import doorstepDelivery from "@/assets/photos/doorstep-delivery.webp";
import driverWindowPortrait from "@/assets/photos/driver-window-portrait.webp";
import driverWindow from "@/assets/photos/driver-window.webp";
import highwayAerial from "@/assets/photos/highway-aerial.webp";
import pitstopShelf from "@/assets/photos/pitstop-shelf.webp";
import pitstopShelves from "@/assets/photos/pitstop-shelves.webp";
import relayHandover from "@/assets/photos/relay-handover.webp";
import routePhone from "@/assets/photos/route-phone.webp";
import sellerDispatch from "@/assets/photos/seller-dispatch.webp";
import sellerPacking from "@/assets/photos/seller-packing.webp";
import truckField from "@/assets/photos/truck-field.webp";
import { RoutePreview } from "@/components/brand/RoutePreview";
import { TrackingChip } from "@/components/brand/TrackingChip";
import { Button } from "@/components/ui/button";
import { CategoryTiles, PitStopCard, TrackingTimeline } from "./homeSections";
import { PublicFooter } from "./PublicFooter";
import { PublicNav } from "./PublicNav";
import { CtaBanner, MoreLink, SectionHeading, StepRow, type Step } from "./publicUi";

const HERO_FACTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Snowflake, title: "Chilled and frozen", text: "Pit-Stop storage" },
  { icon: CalendarClock, title: "Delivery slots", text: "Morning to evening" },
  { icon: Navigation, title: "Live tracking", text: "Every leg on the map" },
];

const STEPS: Step[] = [
  {
    image: sellerPacking,
    alt: "A seller checking boxes against the order on a tablet",
    focus: "object-[30%_50%]",
    title: "Buyer orders, seller packs",
    text: "The buyer picks a delivery day and a morning, noon or evening slot. The seller accepts and packs it.",
  },
  {
    image: courierTrolley,
    alt: "A driver wheeling boxes to an open delivery van",
    title: "First driver picks up",
    text: "MDTMS joins drivers' zones into one route. The first driver collects the order at the seller's door.",
  },
  {
    image: relayHandover,
    alt: "One driver passing a box to the next at an open van",
    title: "Drivers relay it",
    text: "Each driver carries one leg and hands over directly, or at a Pit-Stop when they can't meet.",
  },
  {
    image: doorstepDelivery,
    alt: "A courier delivering a box at a front door",
    title: "Delivered and rated",
    text: "The last driver brings it to the door. The buyer rates every driver and Pit-Stop on the way.",
  },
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
    image: sellerDispatch,
    alt: "A seller loading boxes into a van while a colleague checks the order",
    role: "sender",
    title: "Sellers",
    cta: "Join as a seller",
    points: ["List fresh produce, meat and meals", "Accept orders and pack them", "Follow each package to the buyer"],
  },
  {
    image: driverWindow,
    alt: "A smiling driver handing a parcel from his van window",
    role: "driver",
    title: "Drivers",
    cta: "Join as a driver",
    points: ["Set your zones, slots and prices", "Accept the legs that suit you", "Get paid for every leg you carry"],
  },
  {
    image: courierAtDoor,
    alt: "A buyer opening the door to a courier with a parcel",
    role: "receiver",
    title: "Buyers",
    cta: "Join as a buyer",
    points: ["Order with a delivery day and slot", "See your order move on the map", "Rate the drivers and Pit-Stops"],
  },
  {
    image: pitstopShelf,
    alt: "A Pit-Stop Provider checking parcels on a storage shelf",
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

      {/* Fresh food */}
      <section id="categories" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="Fresh food"
            title="What local sellers deliver"
            text="Sellers list what they grow, rear and cook. Drivers keep it moving and chilled Pit-Stops keep it cold."
            align="left"
            action={<MoreLink href="/fresh-food">More about fresh food</MoreLink>}
          />
          <CategoryTiles />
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
          <StepRow steps={STEPS} surface="card" />
          <div className="mt-12 flex justify-center">
            <MoreLink href="/how-it-works">See how it works, step by step</MoreLink>
          </div>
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
            <TrackingTimeline />
            <div className="mt-8">
              <MoreLink href="/tracking">More about tracking</MoreLink>
            </div>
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
              src={truckField}
              alt="A truck crossing open country at dusk"
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 470px, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <p className="text-xl font-semibold leading-snug">Further than one driver can go</p>
              <p className="mt-1 max-w-xs text-sm text-white/80">
                A relay of drivers carries each order across zones no single driver covers.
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
          <div className="mt-12 flex justify-center">
            <MoreLink href="/who-its-for">Compare the four roles</MoreLink>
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
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href="/register?role=pitstop">
                <Button size="lg" className="h-12 rounded-xl px-6 text-sm">
                  List your storage <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <MoreLink href="/pit-stops">How Pit-Stops work</MoreLink>
            </div>
          </div>
          <div className="relative lg:pb-36">
            <div className="relative ml-auto aspect-[4/3] overflow-hidden rounded-3xl bg-muted shadow-float lg:w-[88%]">
              <Image
                src={pitstopShelves}
                alt="Parcels on storage shelves, waiting for the next driver"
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

      <CtaBanner
        photo={highwayAerial}
        title="Ready to deliver further?"
        text="Create your account, choose your role and set up in a few minutes."
        primary={{ label: "Get started", href: "/register" }}
        secondary={{ label: "Sign in", href: "/login" }}
      />

      <PublicFooter />
    </div>
  );
}

/** The hero photos: a driver at his van window, a route on a phone, and two cards from the app. */
function HeroCollage() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] animate-fade-in-up [animation-delay:150ms] lg:max-w-none">
      <div className="relative ml-auto aspect-[4/5] w-[80%] overflow-hidden rounded-[2rem] bg-muted shadow-float">
        <Image
          src={driverWindowPortrait}
          alt="A smiling delivery driver handing a parcel from his van window"
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 1024px) 440px, 80vw"
          className="object-cover"
        />
      </div>
      <div className="absolute bottom-[12%] left-0 aspect-square w-[40%] overflow-hidden rounded-3xl bg-muted shadow-float ring-[6px] ring-card">
        <Image
          src={routePhone}
          alt="A phone on a car mount showing the next turn of the route"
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

      <TrackingChip className="absolute -bottom-6 right-[4%] w-64" />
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
