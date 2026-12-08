import { Bell, Hash, KeyRound, ListChecks, Navigation, ShoppingBasket, Store, Truck, Warehouse } from "lucide-react";
import courierAtDoor from "@/assets/photos/courier-at-door.webp";
import courierPhone from "@/assets/photos/courier-phone.webp";
import parcelDropbox from "@/assets/photos/parcel-dropbox.webp";
import parcelScan from "@/assets/photos/parcel-scan.webp";
import phoneMap from "@/assets/photos/phone-map.webp";
import { RoutePreview } from "@/components/brand/RoutePreview";
import { TrackingTimeline } from "./homeSections";
import {
  CtaBanner,
  ExploreMore,
  IconCard,
  LinkButton,
  PageHero,
  PhotoCard,
  PublicShell,
  SectionHeading,
} from "./publicUi";

const VIEWS = [
  {
    icon: ShoppingBasket,
    title: "Buyers",
    text: "Where the order is, who is carrying it and the delivery day and slot.",
  },
  {
    icon: Store,
    title: "Sellers",
    text: "Each package from your door to the buyer's, leg by leg.",
  },
  {
    icon: Truck,
    title: "Drivers",
    text: "Your pickups and hand-overs, with the time and the next driver's name.",
  },
  {
    icon: Warehouse,
    title: "Pit-Stop Providers",
    text: "Packages on their way to your boxes, and who collects each one.",
  },
];

const PROOF = [
  {
    photo: parcelScan,
    alt: "A phone scanning the label on a parcel",
    icon: Hash,
    title: "A number for every package",
    text: "Each order gets its own package number, such as PKG-00128, so anyone on the route can find it in seconds.",
  },
  {
    photo: parcelDropbox,
    alt: "A courier leaving a parcel in a locked drop box at a front door",
    focus: "object-[50%_66%]",
    icon: KeyRound,
    title: "Codes at Pit-Stops",
    text: "A package left at a Pit-Stop is only released to the next driver on the route, with a release code.",
  },
  {
    photo: courierPhone,
    alt: "A courier checking his phone while carrying a parcel",
    focus: "object-[50%_30%]",
    icon: Bell,
    title: "Updates as it moves",
    text: "Notifications when a package is picked up, handed over and delivered, so nobody has to ask.",
  },
];

export function TrackingPage() {
  return (
    <PublicShell>
      <PageHero
        crumb="Tracking"
        eyebrow="Tracking"
        icon={Navigation}
        title="See every leg, from the seller to the door"
        text="Buyers, sellers and drivers follow the same route: who has the package, where it is now and what happens next."
        photo={phoneMap}
        alt="A driver checking the route on a phone in the cab"
        focus="object-[70%_50%]"
        actions={
          <>
            <LinkButton href="/login?redirect=/track" arrow>
              Track a delivery
            </LinkButton>
            <LinkButton href="/how-it-works" variant="glass">
              How it works
            </LinkButton>
          </>
        }
        facts={[
          { icon: Hash, title: "Package numbers", text: "One for every order" },
          { icon: KeyRound, title: "Release codes", text: "At every Pit-Stop" },
          { icon: ListChecks, title: "Custody log", text: "Every hand-over with a time" },
        ]}
      />

      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-24">
        <div>
          <SectionHeading
            eyebrow="One timeline"
            title="The whole trip in one place"
            text="Every pickup, hand-over and delivery updates the same timeline and map, so the buyer never needs to know how the relay works."
            align="left"
            className="mb-8 lg:mb-8"
          />
          <TrackingTimeline />
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-primary/10 blur-2xl" aria-hidden />
          <RoutePreview className="relative" />
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="For every role"
            title="What each person sees"
            text="The same delivery, shown the way each person needs it."
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VIEWS.map((view) => (
              <IconCard key={view.title} {...view} className="bg-background" />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading
          eyebrow="Safe hand-overs"
          title="Proof at every hand-over"
          text="Every drop-off, check-in and release is recorded with a time, so it is always clear who had the package."
        />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PROOF.map((item) => (
            <PhotoCard key={item.title} {...item} />
          ))}
        </div>
      </section>

      <ExploreMore current="/tracking" />
      <CtaBanner
        photo={courierAtDoor}
        focus="object-[50%_35%]"
        title="Know where your order is"
        text="Sign in to follow your deliveries, or create an account to send or receive your first one."
        primary={{ label: "Create account", href: "/register" }}
        secondary={{ label: "Sign in", href: "/login?redirect=/track" }}
      />
    </PublicShell>
  );
}
