import type { StaticImageData } from "next/image";
import { ShieldCheck, ShoppingBasket, Store, Truck, Users, Warehouse, type LucideIcon } from "lucide-react";
import courierAtDoor from "@/assets/photos/courier-at-door.webp";
import couriersVan from "@/assets/photos/couriers-van.webp";
import doorstepDelivery from "@/assets/photos/doorstep-delivery.webp";
import driverWindow from "@/assets/photos/driver-window.webp";
import pitstopShelf from "@/assets/photos/pitstop-shelf.webp";
import sellerDispatch from "@/assets/photos/seller-dispatch.webp";
import {
  CheckList,
  CtaBanner,
  ExploreMore,
  LinkButton,
  PageHero,
  PhotoRow,
  PublicShell,
  RowHeading,
} from "./publicUi";

const ROLES: {
  id: string;
  role: string;
  icon: LucideIcon;
  label: string;
  photo: StaticImageData;
  alt: string;
  focus?: string;
  title: string;
  text: string;
  does: string[];
  gets: string[];
  cta: string;
}[] = [
  {
    id: "sellers",
    role: "sender",
    icon: Store,
    label: "Sellers",
    photo: sellerDispatch,
    alt: "A seller loading boxes into a van while a colleague checks the order",
    title: "Sell fresh food further than you can drive",
    text: "List what you grow, rear or cook. MDTMS finds drivers whose zones connect your door to the buyer's.",
    does: [
      "List products with photos, price, stock and harvest date",
      "Set each package's size, weight and temperature",
      "Accept orders and pack them for the first driver",
    ],
    gets: [
      "Buyers beyond your own delivery area",
      "Pay to Forwarder, cash on delivery, cash or online",
      "Every package followed to the buyer",
    ],
    cta: "Join as a seller",
  },
  {
    id: "drivers",
    role: "driver",
    icon: Truck,
    label: "Drivers",
    photo: driverWindow,
    alt: "A smiling driver handing a parcel from his van window",
    focus: "object-[50%_30%]",
    title: "Drive your zone, earn on every leg",
    text: "Mark the area you cover and when you drive. Carry one leg of each delivery and hand over to the next driver.",
    does: [
      "Draw your zones on the map, by road, air or sea",
      "Set your time slots, cooler and size and weight limits",
      "Answer cost requests and accept the legs that suit you",
    ],
    gets: [
      "Your own price per zone, or the system price",
      "Pickup and hand-over times for every shipment",
      "Earnings and ratings for every leg you carry",
    ],
    cta: "Join as a driver",
  },
  {
    id: "buyers",
    role: "receiver",
    icon: ShoppingBasket,
    label: "Buyers",
    photo: courierAtDoor,
    alt: "A buyer opening the door to a courier with a parcel",
    title: "Fresh food, brought to your door",
    text: "Order from local sellers, choose a delivery day and slot, and follow your order on the map until it arrives.",
    does: [
      "Order with a delivery day and slot",
      "Pay the way the seller accepts",
      "Rate the drivers and Pit-Stops who carried it",
    ],
    gets: [
      "Food from sellers no single driver could reach",
      "A package number to track every order",
      "The name of whoever is carrying it now",
    ],
    cta: "Join as a buyer",
  },
  {
    id: "pitstop-providers",
    role: "pitstop",
    icon: Warehouse,
    label: "Pit-Stop Providers",
    photo: pitstopShelf,
    alt: "A Pit-Stop Provider checking parcels on a storage shelf",
    focus: "object-[50%_60%]",
    title: "Turn spare space into a hand-over point",
    text: "Rent out storage boxes by the hour. Drivers drop packages off and the next driver collects them.",
    does: [
      "List each box with its size, weight limit, temperature and hours",
      "Check packages in and note their condition",
      "Release each package to the next driver by code",
    ],
    gets: [
      "An hourly fee for every package you store",
      "Bookings you can see before drivers arrive",
      "Ratings from buyers and sellers",
    ],
    cta: "Join as a Pit-Stop Provider",
  },
];

export function WhoItsForPage() {
  return (
    <PublicShell>
      <PageHero
        crumb="Who it's for"
        eyebrow="Who it's for"
        icon={Users}
        title="One platform, four ways to join"
        text="Sell, drive, buy or store. Pick the role that fits what you do, or several, and switch between them at any time."
        photo={couriersVan}
        alt="Two couriers carrying a box from a delivery van"
        focus="object-[60%_50%]"
        actions={
          <>
            <LinkButton href="/register" arrow>
              Get started
            </LinkButton>
            <LinkButton href="/how-it-works" variant="glass">
              How it works
            </LinkButton>
          </>
        }
      />

      <nav aria-label="Roles" className="border-b border-border bg-card">
        <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2.5 px-6 py-5">
          {ROLES.map(({ id, icon: Icon, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary"
              >
                <Icon className="h-4 w-4 text-primary" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto max-w-6xl space-y-20 px-6 py-16 lg:space-y-28 lg:py-24">
        {ROLES.map((role, i) => (
          <section key={role.id} id={role.id} className="scroll-mt-24" aria-label={role.label}>
            <PhotoRow photo={role.photo} alt={role.alt} focus={role.focus} reverse={i % 2 === 1}>
              <RowHeading icon={role.icon} eyebrow={role.label} title={role.title} text={role.text} />
              <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold">What you do</p>
                  <CheckList items={role.does} className="mt-3" />
                </div>
                <div>
                  <p className="text-sm font-semibold">What you get</p>
                  <CheckList items={role.gets} className="mt-3" />
                </div>
              </div>
              <LinkButton href={`/register?role=${role.role}`} arrow className="mt-8">
                {role.cta}
              </LinkButton>
            </PhotoRow>
          </section>
        ))}
      </div>

      <section className="bg-accent">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-12 sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card text-primary shadow-card">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-xl font-semibold">Looked after by a System Admin</h2>
            <p className="mt-1 max-w-3xl text-muted-foreground">
              A System Admin approves every Pit-Stop box, sets prices for quote requests and keeps an eye on every
              order, so the relay stays safe for everyone.
            </p>
          </div>
        </div>
      </section>

      <ExploreMore current="/who-its-for" />
      <CtaBanner
        photo={doorstepDelivery}
        focus="object-[60%_40%]"
        title="Find your place in the relay"
        text="Create your account with the role that fits you. You can add more roles later."
        primary={{ label: "Get started", href: "/register" }}
        secondary={{ label: "Sign in", href: "/login" }}
      />
    </PublicShell>
  );
}
