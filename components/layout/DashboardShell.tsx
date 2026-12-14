"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PayoutReminder } from "@/components/payouts/PayoutReminder";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

interface PageHeading {
  title?: string;
  subtitle?: string;
}

interface DashboardShellProps extends PageHeading {
  children: React.ReactNode;
}

/** Lets the page on screen put its title in the frame's top bar. */
const HeadingContext = createContext<((heading: PageHeading | null) => void) | null>(null);

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The signed-in frame: sidebar, top bar and the scrolling page area. It sits in
 * the (protected) layout, so it stays mounted while the pages inside it change.
 */
export function DashboardFrame({ children }: { children: React.ReactNode }) {
  // The mobile nav drawer state lives here so Header (hamburger button) and
  // Sidebar (drawer surface) can coordinate without a separate context.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [heading, setHeading] = useState<PageHeading | null>(null);
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const openMobileNav = useCallback(() => setMobileNavOpen(true), []);

  // The page area keeps its scroll position between pages, so start each page at the top.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <HeadingContext.Provider value={setHeading}>
      <div className="h-screen flex bg-background overflow-hidden">
        <Sidebar mobileOpen={mobileNavOpen} onMobileClose={closeMobileNav} />
        <div className="flex-1 flex flex-col min-w-0">
          <Header title={heading?.title} subtitle={heading?.subtitle} onOpenMobileNav={openMobileNav} />
          <main ref={mainRef} className="flex-1 overflow-auto py-4">
            <PayoutReminder />
            {children}
          </main>
        </div>
      </div>
    </HeadingContext.Provider>
  );
}

/**
 * A page's content and its title in the top bar. Inside the (protected) layout
 * the frame already exists, so this only sets the title; anywhere else it draws
 * the frame itself.
 */
export function DashboardShell({ children, title, subtitle }: DashboardShellProps) {
  const setHeading = useContext(HeadingContext);

  useIsomorphicLayoutEffect(() => {
    setHeading?.({ title, subtitle });
  }, [setHeading, title, subtitle]);

  useIsomorphicLayoutEffect(() => {
    if (!setHeading) return;
    return () => setHeading(null);
  }, [setHeading]);

  if (!setHeading) {
    return (
      <DashboardFrame>
        <DashboardShell title={title} subtitle={subtitle}>
          {children}
        </DashboardShell>
      </DashboardFrame>
    );
  }
  return <>{children}</>;
}
