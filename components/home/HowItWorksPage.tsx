import type { StaticImageData } from "next/image";
import {
  Coins,
  HandCoins,
  Navigation,
  Plane,
  Route,
  Ship,
  Truck,
  Warehouse,
  Waypoints,
} from "lucide-react";
import courierTrolley from "@/assets/photos/courier-trolley.webp";
import doorstepDelivery from "@/assets/photos/doorstep-delivery.webp";
import driverVest from "@/assets/photos/driver-vest.webp";
import highwayAerial from "@/assets/photos/highway-aerial.webp";
import relayHandover from "@/assets/photos/relay-handover.webp";
import sellerPacking from "@/assets/photos/seller-packing.webp";
import {
  CheckList,
  CtaBanner,
  ExploreMore,
  IconCard,
  LinkButton,
  PageHero,
  PhotoRow,
  PublicShell,
  RowHeading,
  SectionHeading,
} from "./publicUi";

const JOURNEY: {
  photo: StaticImageData;
  alt: string;
  focus?: string;
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
}[] = [
  {
    photo: sellerPacking,
    alt: "A seller checking boxes against the order on a tablet",
    focus: "object-[30%_50%]",
    eyebrow: "Order and pack",
    title: "The buyer orders, the seller packs",
    text: "A buyer orders from a seller's listing and picks a delivery day and a slot: morning, noon, evening or anytime. The seller accepts the order and packs it to travel.",
    points: [
      "Every listing records its package size, weight and temperature",
      "Buyers pay the way the seller accepts: Pay to Forwarder, cash on delivery, cash or online",
      "Sellers can also let buyers collect the order themselves",
    ],
  },
  {
    photo: highwayAerial,
    alt: "A city highway interchange seen from above",
    eyebrow: "Plan the route",
    title: "MDTMS joins driver zones into one route",
    text: "Drivers mark the zones they cover on the map. MDTMS links neighbouring zones into one route from the seller's door to the buyer's, using only drivers who can carry the order.",
    points: [
      "Each zone has its own time slots and size and weight limits",
      "Chilled and frozen orders only go to drivers with a cooler",
      "When no zone reaches the buyer, drivers next to the gap are asked to cover it",
      "Every driver confirms their leg before the trip starts",
    ],
  },
  {
    photo: driverVest,
    alt: "A driver in a hi-vis vest at the wheel of her van, with a parcel beside her",
    focus: "object-[45%_50%]",
    eyebrow: "Relay",
    title: "Drivers carry it leg by leg",
    text: "The first driver picks the order up at the seller's door. Each driver carries one leg and hands over to the next, face to face or at a Pit-Stop on the way.",
    points: [
      "Drivers see the pickup and hand-over times for every shipment",
      "A reminder arrives before each hand-off",
      "At a Pit-Stop, only the next driver can collect the package, with a release code",
    ],
  },
  {
    photo: doorstepDelivery,
    alt: "A courier delivering a box at a front door",
    focus: "object-[60%_50%]",
    eyebrow: "Deliver",
    title: "Delivered to the door, and rated",
    text: "The last driver brings the order to the buyer's door. Buyers and sellers follow every leg on the map until it arrives.",
    points: [
      "For cash on delivery, the last driver collects the money",
      "Buyers and sellers rate every driver and Pit-Stop from 1 to 5",
      "Drivers and Pit-Stop Providers see what they earned",
    ],
  },
];

const MODES = [
  {
    icon: Truck,
    title: "Road",
    text: "Drivers draw the area they cover on the map. MDTMS joins neighbouring zones into one route.",
  },
  {
    icon: Plane,
    title: "Air",
    text: "Air carriers set a departure and an arrival airport. Road drivers take the package to and from them.",
  },
  {
    icon: Ship,
    title: "Sea",
    text: "Sea carriers set the ports they sail between, with road drivers at each end.",
  },
];

const GOOD_TO_KNOW = [
  {
    icon: Warehouse,
    title: "Two drivers can't meet?",
    text: "The package waits at a Pit-Stop on the way, normal, chilled or frozen, until the next driver collects it.",
  },
  {
    icon: Route,
    title: "A gap in the route?",
    text: "Drivers whose zones border the gap are asked to cover it for this order.",
  },
  {
    icon: Coins,
    title: "Who sets the price?",
    text: "Each driver uses their own price for their zone, as a base fee, per km or per hour, or the system price.",
  },
  {
    icon: HandCoins,
    title: "How is it paid?",
    text: "Pay to Forwarder, cash on delivery, cash or online. MDTMS records every payment.",
  },
];

export function HowItWorksPage() {
  return (
    <PublicShell>
      <PageHero
        crumb="How it works"
        eyebrow="How it works"
        icon={Waypoints}
        title="One order, carried by a relay of drivers"
        text="MDTMS splits every delivery into legs. Each driver covers their own zone, Pit-Stops hold packages between hand-overs, and everyone follows the same route."
        photo={relayHandover}
        alt="One driver passing a box to the next at an open delivery van"
        focus="object-[70%_40%]"
        actions={
          <>
            <LinkButton href="/register" arrow>
              Get started
            </LinkButton>
            <LinkButton href="/tracking" variant="glass">
              See tracking
            </LinkButton>
          </>
        }
        facts={[
          { icon: Waypoints, title: "Driver zones", text: "By road, air or sea" },
          { icon: Warehouse, title: "Pit-Stops", text: "Normal, chilled or frozen" },
          { icon: Navigation, title: "One route", text: "Every leg on the map" },
        ]}
      />

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <SectionHeading
          eyebrow="The journey of an order"
          title="From the seller's door to the buyer's"
          text="Four stages, the same for every order, however many drivers it takes."
        />
        <div className="space-y-16 lg:space-y-24">
          {JOURNEY.map((stage, i) => (
            <PhotoRow key={stage.title} photo={stage.photo} alt={stage.alt} focus={stage.focus} reverse={i % 2 === 1}>
              <RowHeading number={i + 1} eyebrow={stage.eyebrow} title={stage.title} text={stage.text} level={3} />
              <CheckList items={stage.points} className="mt-6" />
            </PhotoRow>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="Road, air or sea"
            title="Every kind of leg, one route"
            text="Drivers and carriers add the zones they cover. MDTMS links them, so one order can travel by road, air and sea."
          />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {MODES.map((mode) => (
              <IconCard key={mode.title} {...mode} className="bg-background" />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading
          eyebrow="Good to know"
          title="When things don't line up"
          text="What MDTMS does when two drivers can't meet, a zone is missing or it is time to pay."
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GOOD_TO_KNOW.map((item) => (
            <IconCard key={item.title} {...item} />
          ))}
        </div>
      </section>

      <ExploreMore current="/how-it-works" />
      <CtaBanner
        photo={courierTrolley}
        focus="object-[50%_40%]"
        title="Ready to join the relay?"
        text="Create your account, choose your role and set up in a few minutes."
        primary={{ label: "Get started", href: "/register" }}
        secondary={{ label: "Sign in", href: "/login" }}
      />
    </PublicShell>
  );
}
