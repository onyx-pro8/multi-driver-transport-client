import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, Leaf, type LucideIcon } from "lucide-react";
import couriersVan from "@/assets/photos/couriers-van.webp";
import phoneMap from "@/assets/photos/phone-map.webp";
import pitstopShelves from "@/assets/photos/pitstop-shelves.webp";
import relayHandover from "@/assets/photos/relay-handover.webp";
import vanCargo from "@/assets/photos/van-cargo.webp";
import { cn } from "@/lib/utils";
import { PublicFooter } from "./PublicFooter";
import { PublicNav } from "./PublicNav";
import { PUBLIC_LINKS } from "./publicLinks";

/** The frame of every public page: the top navigation, the page and the footer. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}

type LinkButtonVariant = "primary" | "light" | "glass" | "outline";

const LINK_BUTTON: Record<LinkButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground shadow-card-lg hover:opacity-90",
  light: "bg-white text-[#171a17] hover:bg-white/90",
  glass: "border border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20",
  outline: "border border-primary/25 bg-card text-foreground hover:bg-muted",
};

/** A link that looks like a large button. */
export function LinkButton({
  href,
  variant = "primary",
  arrow = false,
  className,
  children,
}: {
  href: string;
  variant?: LinkButtonVariant;
  arrow?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold transition-colors",
        LINK_BUTTON[variant],
        className
      )}
    >
      {children}
      {arrow ? <ArrowRight className="h-4 w-4" /> : null}
    </Link>
  );
}

export type HeroFact = { icon: LucideIcon; title: string; text: string };

/**
 * The top of a public page: a full-width photo under a charcoal fade, with a
 * breadcrumb, the title and the main actions. The same in light and dark mode.
 */
export function PageHero({
  crumb,
  eyebrow,
  icon: Icon,
  title,
  text,
  photo,
  alt,
  focus = "object-center",
  actions,
  facts,
}: {
  crumb: string;
  eyebrow: string;
  icon: LucideIcon;
  title: string;
  text: string;
  photo: StaticImageData;
  alt: string;
  /** Where the subject sits in the photo, as an object-position class. */
  focus?: string;
  actions?: React.ReactNode;
  facts?: HeroFact[];
}) {
  return (
    <section className="relative isolate overflow-hidden bg-[#0d100d] text-white">
      <Image
        src={photo}
        alt={alt}
        fill
        priority
        placeholder="blur"
        sizes="100vw"
        className={cn("-z-20 object-cover", focus)}
      />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d100d] via-[#0d100d]/80 to-[#0d100d]/30 md:bg-gradient-to-r md:from-[#0d100d]/95 md:via-[#0d100d]/70 md:to-[#0d100d]/5"
        aria-hidden
      />
      <div className="mx-auto flex min-h-[540px] max-w-6xl flex-col justify-end px-6 pb-12 pt-28 md:min-h-[580px] md:justify-center md:pb-16 md:pt-16">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-white/60">
          <Link href="/" className="transition-colors hover:text-white">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span aria-current="page" className="text-white/85">
            {crumb}
          </span>
        </nav>
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#8fd88f] backdrop-blur-md">
          <Icon className="h-3.5 w-3.5" />
          {eyebrow}
        </p>
        <h1 className="mt-5 max-w-2xl text-balance text-[2.5rem] font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.5rem]">
          {title}
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/80">{text}</p>
        {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
        {facts ? (
          <ul className="mt-10 grid max-w-2xl grid-cols-1 gap-4 border-t border-white/15 pt-6 sm:grid-cols-3">
            {facts.map(({ icon: FactIcon, title: factTitle, text: factText }) => (
              <li key={factTitle} className="flex items-start gap-3 sm:block">
                <FactIcon className="h-5 w-5 shrink-0 text-[#6cc76f]" />
                <span className="block sm:mt-2">
                  <span className="block text-sm font-semibold leading-tight">{factTitle}</span>
                  <span className="mt-0.5 block text-xs text-white/65">{factText}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

/** The eyebrow, title and lead text over a section, centred or on the left with an optional link. */
export function SectionHeading({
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

/** A text link with an arrow, for "see more" next to a section heading. */
export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary transition-opacity hover:opacity-80"
    >
      {children} <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

/** A list with a green tick before each line. */
export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("space-y-2.5 text-sm text-muted-foreground", className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A photo beside its text, for alternating sections. `reverse` puts the photo
 * on the right from lg up; on phones the photo always comes first.
 */
export function PhotoRow({
  photo,
  alt,
  focus,
  reverse = false,
  overlay,
  children,
  className,
}: {
  photo: StaticImageData;
  alt: string;
  focus?: string;
  reverse?: boolean;
  /** A card from the app laid over the photo's lower corner from sm up (on phones it follows the photo). */
  overlay?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16", className)}>
      <div className={cn("relative min-w-0", reverse && "lg:order-last", overlay ? "sm:pb-20" : undefined)}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-muted shadow-card-lg">
          <Image
            src={photo}
            alt={alt}
            fill
            placeholder="blur"
            sizes="(min-width: 1152px) 544px, (min-width: 1024px) 45vw, 100vw"
            className={cn("object-cover", focus)}
          />
        </div>
        {overlay}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** The heading beside a PhotoRow photo: a numbered or icon eyebrow, the title and a lead line. */
export function RowHeading({
  number,
  icon: Icon,
  eyebrow,
  title,
  text,
  level = 2,
}: {
  number?: number;
  icon?: LucideIcon;
  eyebrow: string;
  title: string;
  text: string;
  level?: 2 | 3;
}) {
  const Title = level === 2 ? "h2" : "h3";
  return (
    <>
      <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
        {number != null ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">
            {number}
          </span>
        ) : Icon ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent">
            <Icon className="h-[18px] w-[18px]" />
          </span>
        ) : null}
        {eyebrow}
      </p>
      <Title className="mt-4 text-balance text-2xl font-bold tracking-tight sm:text-[2rem] sm:leading-tight">
        {title}
      </Title>
      <p className="mt-3 leading-relaxed text-muted-foreground">{text}</p>
    </>
  );
}

export type Step = {
  title: string;
  text: string;
  /** A photo over the step; without one, the icon sits in a tile. */
  image?: StaticImageData;
  alt?: string;
  focus?: string;
  icon?: LucideIcon;
};

const RING: Record<"card" | "background" | "accent", string> = {
  card: "ring-card",
  background: "ring-background",
  accent: "ring-accent",
};

/**
 * Numbered steps in a row: each number sits under the middle of its photo or
 * icon, with a dashed line from one number to the next on wide screens.
 * `surface` is the section's background, so the ring around each number matches it.
 */
export function StepRow({
  steps,
  surface = "card",
  className,
}: {
  steps: Step[];
  surface?: "card" | "background" | "accent";
  className?: string;
}) {
  const columns = steps.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <ol className={cn("grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2", columns, className)}>
      {steps.map(({ title, text, image, alt, focus, icon: Icon }, i) => (
        <li key={title} className="relative">
          {image ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted shadow-card">
              <Image
                src={image}
                alt={alt ?? ""}
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 100vw"
                className={cn("object-cover", focus)}
              />
            </div>
          ) : Icon ? (
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <Icon className="h-6 w-6" />
            </div>
          ) : null}
          {/* The number sits under the middle of its photo; the dashed line runs to the next number (gap-x-5 = 20px). */}
          <div className="relative mt-5 flex items-center justify-center">
            <span
              className={cn(
                "relative z-10 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-4",
                RING[surface]
              )}
            >
              {i + 1}
            </span>
            {i < steps.length - 1 ? (
              <span
                className="absolute left-[calc(50%+18px)] right-[calc(-50%-2px)] top-1/2 hidden border-t-2 border-dashed border-primary/35 lg:block"
                aria-hidden
              />
            ) : null}
          </div>
          <h3 className="mt-3 text-center text-lg font-semibold">{title}</h3>
          <p className="mx-auto mt-1.5 max-w-xs text-center text-sm leading-relaxed text-muted-foreground">{text}</p>
        </li>
      ))}
    </ol>
  );
}

/** A small card with an icon, a title and a line of text. */
export function IconCard({
  icon: Icon,
  title,
  text,
  className,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-6 shadow-card", className)}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}

/** A card with a photo on top, then a title and a short text. */
export function PhotoCard({
  photo,
  alt,
  focus,
  icon: Icon,
  title,
  text,
}: {
  photo: StaticImageData;
  alt: string;
  focus?: string;
  icon?: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={photo}
          alt={alt}
          fill
          placeholder="blur"
          sizes="(min-width: 1024px) 360px, (min-width: 768px) 33vw, 100vw"
          className={cn("object-cover", focus)}
        />
      </div>
      <div className="flex flex-1 gap-4 p-6">
        {Icon ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="h-5 w-5" />
          </span>
        ) : null}
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
        </div>
      </div>
    </article>
  );
}

/** The dark photo banner that closes a page, with two actions. */
export function CtaBanner({
  photo,
  focus,
  eyebrow = "Start today",
  title,
  text,
  primary,
  secondary,
}: {
  photo: StaticImageData;
  focus?: string;
  eyebrow?: string;
  title: string;
  text: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-charcoal text-white shadow-float">
        <Image
          src={photo}
          alt=""
          fill
          placeholder="blur"
          sizes="(min-width: 1152px) 1104px, 100vw"
          className={cn("object-cover", focus)}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0d100d]/95 via-[#0d100d]/70 to-[#0d100d]/10" aria-hidden />
        <div className="relative max-w-xl px-8 py-14 sm:px-12 sm:py-16">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#6cc76f]">
            <Leaf className="h-3.5 w-3.5" /> {eyebrow}
          </p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-3 max-w-md text-white/75">{text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={primary.href} arrow>
              {primary.label}
            </LinkButton>
            <LinkButton href={secondary.href} variant="light">
              {secondary.label}
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}

const PAGE_CARDS: Record<string, { photo: StaticImageData; focus?: string; text: string }> = {
  "/fresh-food": { photo: vanCargo, text: "What sellers list, and how it stays fresh on the way." },
  "/how-it-works": { photo: relayHandover, text: "How one order is carried by a relay of drivers." },
  "/tracking": { photo: phoneMap, text: "Follow every leg, from the seller to the door." },
  "/who-its-for": { photo: couriersVan, text: "Sellers, drivers, buyers and Pit-Stop Providers." },
  "/pit-stops": { photo: pitstopShelves, text: "Storage boxes where drivers hand packages over." },
};

/** Photo links to the other public pages, at the foot of each one. */
export function ExploreMore({ current }: { current: string }) {
  const pages = PUBLIC_LINKS.filter((link) => link.href !== current);
  return (
    <section className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading
          eyebrow="Keep exploring"
          title="More about MDTMS"
          text="See the rest of how multi-driver delivery works."
        />
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {pages.map(({ href, label }) => {
            const card = PAGE_CARDS[href];
            return (
              <li key={href}>
                <Link
                  href={href}
                  className="group flex h-full overflow-hidden rounded-2xl border border-border bg-background shadow-card transition-shadow hover:shadow-card-lg sm:flex-col"
                >
                  <span className="relative block w-28 shrink-0 overflow-hidden bg-muted sm:aspect-[16/10] sm:w-auto">
                    <Image
                      src={card.photo}
                      alt=""
                      fill
                      placeholder="blur"
                      sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 112px"
                      className={cn(
                        "object-cover transition-transform duration-500 motion-safe:group-hover:scale-105",
                        card.focus
                      )}
                    />
                  </span>
                  <span className="flex flex-1 flex-col p-4 sm:p-5">
                    <span className="font-semibold">{label}</span>
                    <span className="mt-1 flex-1 text-sm text-muted-foreground">{card.text}</span>
                    <span className="mt-3 inline-flex sm:mt-4 items-center gap-1.5 text-sm font-semibold text-primary">
                      Read more <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
