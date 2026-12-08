"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  getNavSectionsForRole,
  isNavItemActive,
} from "@/components/layout/navConfig";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { UserMenu } from "./UserMenu";

interface SidebarProps {
  /**
   * Mobile drawer open state. The desktop sidebar (>= lg) is always visible
   * regardless of this prop; this only controls the slide-in drawer used on
   * narrow viewports.
   */
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const role = user?.role;

  const sections = role ? getNavSectionsForRole(role) : [];

  // Auto-close the drawer when the user navigates to a new route. Tracking
  // the previous pathname via ref keeps this from firing on the initial mount.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      onMobileClose?.();
    }
  }, [pathname, onMobileClose]);

  // Lock body scroll + dismiss on Escape while the drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen, onMobileClose]);

  const navContent = (
    <>
      <div className="h-20 flex items-center gap-3 px-5 border-b border-sidebar-border">
        <Link href="/dashboard" className="min-w-0 flex-1" aria-label="MDTMS dashboard">
          <BrandWordmark />
        </Link>
        {/* Close button only shows inside the mobile drawer. */}
        <button
          type="button"
          onClick={onMobileClose}
          aria-label="Close navigation"
          className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-strong"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto">
        {sections.map((section, idx) => (
          <div key={section.heading ?? `section-${idx}`} className="space-y-1">
            {section.heading && (
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted">
                {section.heading}
              </p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(pathname, item, section.items);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                    active
                      ? "bg-sidebar-active text-white shadow-[0_8px_20px_-10px_rgba(35,134,54,0.9)]"
                      : "text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-strong",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors",
                      active ? "bg-white/15" : "bg-sidebar-chip group-hover:bg-sidebar-border",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <UserMenu compact />
    </>
  );

  return (
    <>
      {/* Desktop: sticky vertical sidebar (>= lg). */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar sticky top-0 h-screen z-30">
        {navContent}
      </aside>

      {/*
        Mobile: full-screen overlay containing a slide-in drawer. Hidden on
        desktop. We keep the markup mounted (rather than conditional) and use
        opacity/translate transitions so opening + closing animates smoothly.

        z-[1100] is high enough to sit above Leaflet's panes (400) and controls
        (~1000) — otherwise the map's +/- zoom buttons bleed over the drawer.
      */}
      <div
        className={cn(
          "lg:hidden fixed inset-0 z-[1100] transition-opacity duration-200",
          mobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none",
        )}
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          aria-label="Close navigation overlay"
          tabIndex={mobileOpen ? 0 : -1}
          onClick={onMobileClose}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Main navigation"
          className={cn(
            "absolute left-0 top-0 h-full w-72 max-w-[85vw] flex flex-col bg-sidebar shadow-2xl transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {navContent}
        </aside>
      </div>
    </>
  );
}
