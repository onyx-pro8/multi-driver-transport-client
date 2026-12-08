import {
  CalendarCheck,
  KeyRound,
  ListChecks,
  PackageCheck,
  ShieldCheck,
  Snowflake,
  Thermometer,
  ThermometerSnowflake,
  Truck,
  Warehouse,
} from "lucide-react";
import courierTrolley from "@/assets/photos/courier-trolley.webp";
import pitstopCheckin from "@/assets/photos/pitstop-checkin.webp";
import pitstopShelves from "@/assets/photos/pitstop-shelves.webp";
import storageSpace from "@/assets/photos/storage-space.webp";
import { PitStopCard } from "./homeSections";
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
  StepRow,
  type Step,
} from "./publicUi";

/** A Pit-Stop booking's statuses, in order: reserved, dropped off, stored, released. */
const HANDOVER: Step[] = [
  {
    icon: CalendarCheck,
    title: "Booked",
    text: "When a route is confirmed, a box is reserved for the hand-over.",
  },
  {
    icon: Truck,
    title: "Dropped off",
    text: "The first driver drops the package off and records its condition.",
  },
  {
    icon: PackageCheck,
    title: "Stored",
    text: "The provider checks it in, notes the box and confirms the temperature.",
  },
  {
    icon: KeyRound,
    title: "Released",
    text: "The next driver collects it with the release code when their leg starts.",
  },
];

const TEMPERATURES = [
  {
    icon: Thermometer,
    title: "Normal",
    text: "Parcels, dry food and anything that keeps at room temperature.",
  },
  {
    icon: ThermometerSnowflake,
    title: "Chilled",
    text: "Fresh produce, dairy and meals that must stay cold.",
  },
  {
    icon: Snowflake,
    title: "Frozen",
    text: "Frozen meat and meals that must stay frozen until the next driver.",
  },
];

export function PitStopsPage() {
  return (
    <PublicShell>
      <PageHero
        crumb="Pit-Stops"
        eyebrow="Pit-Stops"
        icon={Warehouse}
        title="Storage that keeps the relay moving"
        text="When two drivers can't meet, the package waits in a Pit-Stop box at the right temperature until the next driver collects it with a code."
        photo={pitstopShelves}
        alt="Parcels on storage shelves, waiting for the next driver"
        focus="object-[50%_40%]"
        actions={
          <>
            <LinkButton href="/register?role=pitstop" arrow>
              List your storage
            </LinkButton>
            <LinkButton href="/how-it-works" variant="glass">
              How it works
            </LinkButton>
          </>
        }
        facts={[
          { icon: ShieldCheck, title: "Approved boxes", text: "Checked by the System Admin" },
          { icon: KeyRound, title: "Release codes", text: "Only the next driver collects" },
          { icon: ListChecks, title: "Custody log", text: "Every step with a time" },
        ]}
      />

      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="A Pit-Stop hand-over"
            title="Four steps, all on record"
            text="Each step is logged with a time, so the provider, both drivers and the System Admin always know who has the package."
          />
          <StepRow steps={HANDOVER} surface="card" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <PhotoRow
          photo={pitstopCheckin}
          alt="A Pit-Stop Provider checking a parcel in against a clipboard"
          focus="object-[50%_40%]"
          overlay={
            <PitStopCard className="relative z-10 -mt-14 ml-auto w-[92%] sm:absolute sm:bottom-0 sm:right-0 sm:mt-0 sm:w-[72%] lg:-right-6 lg:w-[80%]" />
          }
        >
          <RowHeading
            icon={Warehouse}
            eyebrow="For Pit-Stop Providers"
            title="Earn from the space you already have"
            text="Shops, cafés and storage owners rent out boxes by the hour. You decide what you store, when you are open and what it costs."
          />
          <CheckList
            className="mt-6"
            items={[
              "List each box with its size, weight limit, quantity, temperature, hours and hourly cost",
              "The System Admin approves it before drivers can choose it",
              "See what is on its way, what to check in, what is stored and what has been collected",
              "Report a problem: no space, the wrong temperature, damage or a late driver",
              "Earn an hourly fee for every package you store",
            ]}
          />
          <LinkButton href="/register?role=pitstop" arrow className="mt-8">
            List your storage
          </LinkButton>
        </PhotoRow>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <PhotoRow photo={courierTrolley} alt="A driver wheeling boxes to an open delivery van" reverse>
            <RowHeading
              icon={Truck}
              eyebrow="For drivers"
              title="Hand over without waiting for each other"
              text="When the next driver isn't there yet, drop the package off at a Pit-Stop and carry on with your day."
            />
            <CheckList
              className="mt-6"
              items={[
                "Choose a Pit-Stop for each of your zones, or let MDTMS pick one",
                "Find approved Pit-Stops near your route on the map",
                "Get a reminder before each hand-off",
                "Collect with the release code when your leg starts",
              ]}
            />
            <LinkButton href="/register?role=driver" arrow className="mt-8">
              Join as a driver
            </LinkButton>
          </PhotoRow>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading
          eyebrow="Normal, chilled or frozen"
          title="The right box for every order"
          text="Each box has one temperature. Storage rates follow it, unless the provider sets their own hourly cost."
        />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {TEMPERATURES.map((item) => (
            <IconCard key={item.title} {...item} />
          ))}
        </div>
      </section>

      <ExploreMore current="/pit-stops" />
      <CtaBanner
        photo={storageSpace}
        focus="object-[60%_50%]"
        title="Have space to spare?"
        text="List your storage boxes and earn an hourly fee for every package that passes through."
        primary={{ label: "List your storage", href: "/register?role=pitstop" }}
        secondary={{ label: "Sign in", href: "/login" }}
      />
    </PublicShell>
  );
}
