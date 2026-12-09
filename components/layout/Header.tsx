"use client";

import { Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { setSidebarCollapsed } from "@/lib/sidebarState";
import { NotificationBell } from "./NotificationBell";
import { RoleSwitcher } from "./RoleSwitcher";
import { UserMenu } from "./UserMenu";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  /**
   * Called when the user taps the hamburger button on narrow viewports.
   * The button is only rendered when this handler is supplied.
   */
  onOpenMobileNav?: () => void;
}

const iconButton =
  "h-10 w-10 inline-flex items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition-colors";

/** Order number typed in "Track number": "#123", "M-123" or "123". */
function parseOrderNumber(value: string): number | null {
  const match = value.trim().match(/(\d{1,9})/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function Header({
  title = "Dashboard",
  subtitle = "Overview of your multi-driver transport operations.",
  onOpenMobileNav,
}: HeaderProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [trackNumber, setTrackNumber] = useState("");
  const [trackError, setTrackError] = useState(false);
  const sidebarCollapsed = useSidebarCollapsed();
  const sidebarLabel = sidebarCollapsed ? "Expand the sidebar" : "Minimize the sidebar";

  useEffect(() => setMounted(true), []);

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark";

  function handleTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = parseOrderNumber(trackNumber);
    if (!id) {
      setTrackError(true);
      return;
    }
    setTrackError(false);
    setTrackNumber("");
    const base = user?.role === "driver" ? "/confirmations/order" : "/orders";
    router.push(`${base}/${id}/tracking`);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md overflow-visible">
      <div className="h-20 flex items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileNav && (
            <button
              type="button"
              aria-label="Open navigation"
              onClick={onOpenMobileNav}
              className={`${iconButton} lg:hidden shrink-0`}
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarLabel}
            title={sidebarLabel}
            className={`${iconButton} hidden lg:inline-flex shrink-0`}
          >
            {/* The collapsed: variant picks the icon, so it is right from the first paint. */}
            <PanelLeftClose className="h-4 w-4 collapsed:hidden" />
            <PanelLeftOpen className="hidden h-4 w-4 collapsed:block" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-semibold tracking-tight leading-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden sm:block text-sm text-muted-foreground mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 overflow-visible">
          <form onSubmit={handleTrack} className="hidden xl:block" role="search">
            <label className="sr-only" htmlFor="header-track-number">
              Track number
            </label>
            <div
              className={`flex h-10 w-48 2xl:w-64 items-center gap-2 rounded-full border bg-card px-3.5 transition-colors focus-within:border-primary ${
                trackError ? "border-danger" : "border-border"
              }`}
            >
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                id="header-track-number"
                value={trackNumber}
                onChange={(event) => {
                  setTrackNumber(event.target.value);
                  setTrackError(false);
                }}
                placeholder="Track number"
                inputMode="numeric"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </form>
          <RoleSwitcher />
          <button
            type="button"
            className={iconButton}
            aria-label={mounted && isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={mounted && isDark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            {mounted ? (
              isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
