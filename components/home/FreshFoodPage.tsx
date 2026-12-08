import {
  CalendarClock,
  Clock,
  Leaf,
  Snowflake,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  ThermometerSnowflake,
} from "lucide-react";
import coolerBag from "@/assets/photos/cooler-bag.webp";
import courierBox from "@/assets/photos/courier-box.webp";
import sellerPacking from "@/assets/photos/seller-packing.webp";
import vanCargo from "@/assets/photos/van-cargo.webp";
import { CategoryTiles } from "./homeSections";
import {
  CheckList,
  CtaBanner,
  ExploreMore,
  IconCard,
  LinkButton,
  MoreLink,
  PageHero,
  PhotoRow,
  PublicShell,
  RowHeading,
  SectionHeading,
} from "./publicUi";

/** How a seller labels a listing's temperature, and what that means on the road. */
const TEMPERATURES = [
  {
    icon: Thermometer,
    title: "Normal",
    text: "Produce, bread and pantry food that travels at room temperature.",
  },
  {
    icon: ThermometerSnowflake,
    title: "Cooler",
    text: "Meat, dairy and meals, carried only by drivers with a storage cooler.",
  },
  {
    icon: Snowflake,
    title: "Frozen",
    text: "Frozen food, kept frozen in coolers and frozen Pit-Stop boxes.",
  },
];

const SLOTS = [
  { icon: Sunrise, title: "Morning", text: "Before lunch" },
  { icon: Sun, title: "Noon", text: "Around midday" },
  { icon: Sunset, title: "Evening", text: "After work" },
  { icon: Clock, title: "Anytime", text: "Whenever a driver can" },
];

export function FreshFoodPage() {
  return (
    <PublicShell>
      <PageHero
        crumb="Fresh food"
        eyebrow="Fresh food"
        icon={Leaf}
        title="Fresh food, packed to travel"
        text="Sellers list vegetables, fruit, meat and meals. Drivers with coolers and chilled Pit-Stops keep every order at the right temperature, all the way to the buyer's door."
        photo={vanCargo}
        alt="The back of a delivery van packed with boxes and a crate of fresh produce"
        focus="object-[50%_60%]"
        actions={
          <>
            <LinkButton href="/register?role=sender" arrow>
              Sell your food
            </LinkButton>
            <LinkButton href="/register?role=receiver" variant="glass">
              Order fresh food
            </LinkButton>
          </>
        }
        facts={[
          { icon: Snowflake, title: "Cooler drivers", text: "For chilled and frozen orders" },
          { icon: CalendarClock, title: "Delivery slots", text: "Morning, noon or evening" },
          { icon: Sprout, title: "Harvest dates", text: "On every listing" },
        ]}
      />

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading
          eyebrow="What sellers list"
          title="Five kinds of fresh food"
          text="Every listing shows photos, the price, the stock left and the harvest date."
          align="left"
          action={<MoreLink href="/register?role=sender">Start selling</MoreLink>}
        />
        <CategoryTiles />
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <PhotoRow photo={coolerBag} alt="A courier carrying an insulated delivery bag" focus="object-[50%_35%]">
            <RowHeading
              icon={ThermometerSnowflake}
              eyebrow="Kept at the right temperature"
              title="Cold food stays cold"
              text="Sellers set the temperature on every listing. MDTMS only routes it through drivers and Pit-Stops that can keep it that way."
            />
            <ul className="mt-6 space-y-4">
              {TEMPERATURES.map(({ icon: Icon, title, text }) => (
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
            <p className="mt-6 text-sm text-muted-foreground">
              Pit-Stops confirm the temperature when they check a cold package in.
            </p>
          </PhotoRow>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <PhotoRow
          photo={sellerPacking}
          alt="A seller checking boxes against the order on a tablet"
          focus="object-[30%_50%]"
          reverse
        >
          <RowHeading
            icon={Leaf}
            eyebrow="Every listing travels well"
            title="Packed for the drivers who carry it"
            text="Sellers describe each package, so MDTMS can match it with drivers who are able to carry it."
          />
          <CheckList
            className="mt-6"
            items={[
              "The package size and weight per unit, matched to each driver's limits",
              "Where to pick it up, or let the buyer collect it",
              "The harvest date, so buyers know how fresh it is",
              "The payments you accept: Pay to Forwarder, cash on delivery, cash or online",
            ]}
          />
        </PhotoRow>
      </section>

      <section className="bg-accent">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            eyebrow="Delivery slots"
            title="Delivered when it suits the buyer"
            text="Buyers pick a delivery day and a slot. Drivers only get legs in the slots they drive."
          />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {SLOTS.map((slot) => (
              <IconCard key={slot.title} {...slot} />
            ))}
          </div>
        </div>
      </section>

      <ExploreMore current="/fresh-food" />
      <CtaBanner
        photo={courierBox}
        focus="object-[50%_6%]"
        title="Ready to sell further?"
        text="List your food once, and a relay of drivers takes it to buyers you could never reach alone."
        primary={{ label: "Sell your food", href: "/register?role=sender" }}
        secondary={{ label: "Sign in", href: "/login" }}
      />
    </PublicShell>
  );
}
