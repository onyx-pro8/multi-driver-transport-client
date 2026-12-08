"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowLeft, Leaf, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import driverCab from "@/assets/photos/driver-cab.webp";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { TrackingChip } from "@/components/brand/TrackingChip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  /** The photo behind the brand panel; a driver in her cab by default. */
  photo?: StaticImageData;
  /** Which part of the photo the banner on phones shows. */
  stripFocus?: string;
}

const POINTS = [
  "Each driver carries one leg inside their own zone",
  "Packages wait safely at Pit-Stops between hand-overs",
  "Sellers and buyers follow every package on the map",
];

export function AuthShell({
  title,
  subtitle,
  children,
  photo = driverCab,
  stripFocus = "object-[50%_30%]",
}: AuthShellProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel: a full-bleed photo under a charcoal gradient, the same in light and dark mode. */}
      <div className="dark relative hidden overflow-hidden bg-[#0d100d] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[48%] lg:self-start xl:w-1/2">
        <Image src={photo} alt="" fill priority placeholder="blur" sizes="50vw" className="object-cover" />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d100d] via-[#0d100d]/60 to-[#0d100d]/30"
          aria-hidden
        />

        <div className="relative z-10 flex w-full flex-col justify-between gap-10 p-12 xl:p-16">
          <Link
            href="/"
            className="w-fit animate-fade-in rounded-2xl bg-[#0d100d]/55 py-2 pl-2 pr-4 backdrop-blur-md"
            aria-label="MDTMS home"
          >
            <BrandWordmark inverted />
          </Link>

          <div className="animate-fade-in-up [animation-delay:120ms]">
            <TrackingChip className="mb-8 w-72 border-white/10 bg-[#151915]/90 backdrop-blur-md" />
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#6cc76f] backdrop-blur-md">
              <Leaf className="h-3.5 w-3.5" />
              Freshness at your doorstep
            </p>
            <h1 className="max-w-md text-balance text-3xl font-bold leading-tight tracking-tight xl:text-[2.6rem]">
              Fresh food, relayed from driver to driver
            </h1>
            <ul className="mt-6 space-y-2.5 text-sm text-white/80">
              {POINTS.map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3fb950]" />
                  {point}
                </li>
              ))}
            </ul>
            <p className="mt-10 text-xs text-white/55">For Drivers, Sellers, Buyers and Pit-Stop Providers</p>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex min-h-screen flex-1 flex-col">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-accent/70 via-background to-background lg:hidden" />

        <div className="relative flex items-center justify-between px-6 py-4 lg:px-10">
          <Link href="/" className="animate-fade-in lg:hidden" aria-label="MDTMS home">
            <BrandWordmark />
          </Link>
          <Link
            href="/"
            className="hidden items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground lg:inline-flex"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="ml-auto">
            <Button
              variant="outline"
              size="sm"
              aria-label={mounted && isDark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              {mounted && isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center px-6 pb-12">
          <div className="w-full max-w-md animate-fade-in-up">
            <div className="relative mb-6 h-36 overflow-hidden rounded-2xl bg-muted shadow-card lg:hidden">
              <Image src={photo} alt="" fill placeholder="blur" sizes="448px" className={`object-cover ${stripFocus}`} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0d100d]/80 via-[#0d100d]/10 to-transparent" aria-hidden />
              <p className="absolute bottom-3 left-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8fd88f]">
                <Leaf className="h-3.5 w-3.5" />
                Freshness at your doorstep
              </p>
            </div>
            <div className="mb-8 text-center lg:text-left">
              <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            <Card className="border-border/80 bg-card shadow-card-lg">
              <CardContent className="p-6 pt-6">{children}</CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
