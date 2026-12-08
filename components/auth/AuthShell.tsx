"use client";

import Link from "next/link";
import { ArrowLeft, Moon, Sun, Waypoints } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { RoutePreview } from "@/components/brand/RoutePreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const POINTS = [
  "Each driver carries one leg inside their own zone",
  "Packages wait safely at Pit-Stops between hand-overs",
  "Sellers and buyers follow every package on the map",
];

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel: always charcoal, like the app's sidebar. */}
      <div className="dark relative hidden overflow-hidden bg-[#0d100d] text-white lg:flex lg:w-[48%] xl:w-1/2">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:22px_22px]"
          aria-hidden
        />
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#238636]/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 right-[-80px] h-96 w-96 rounded-full bg-[#2ea043]/15 blur-3xl" aria-hidden />

        <div className="relative z-10 flex w-full flex-col justify-between gap-10 p-12 xl:p-16">
          <Link href="/" className="w-fit animate-fade-in" aria-label="MDTMS home">
            <BrandWordmark inverted />
          </Link>

          <div className="animate-fade-in-up [animation-delay:120ms]">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
              <Waypoints className="h-3.5 w-3.5 text-[#3fb950]" />
              Multi-driver delivery
            </p>
            <h1 className="max-w-md text-balance text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              Deliveries relayed from driver to driver
            </h1>
            <ul className="mt-6 space-y-2.5 text-sm text-white/70">
              {POINTS.map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3fb950]" />
                  {point}
                </li>
              ))}
            </ul>
            <RoutePreview compact className="mt-8 max-w-md border-white/10" />
          </div>

          <p className="text-xs text-white/45 animate-fade-in [animation-delay:300ms]">
            For Drivers, Sellers, Buyers and Pit-Stop Providers
          </p>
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
