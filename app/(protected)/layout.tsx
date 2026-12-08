"use client";

import { usePathname } from "next/navigation";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardFrame } from "@/components/layout/DashboardShell";

/** Signed-in pages that draw their own full screen instead of the sidebar frame. */
const FRAMELESS = ["/welcome"];

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const frameless = FRAMELESS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  // The frame lives here, not in each page, so the sidebar and top bar stay put
  // while the page inside them changes.
  return <AuthGuard>{frameless ? children : <DashboardFrame>{children}</DashboardFrame>}</AuthGuard>;
}
