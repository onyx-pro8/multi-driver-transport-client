"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { getPayoutState } from "@/lib/payoutApi";
import type { PayoutState } from "@/types/payouts";

/**
 * The signed-in person's registration for payouts, for the menu and the
 * reminder on every page. Null while it loads, and for buyers and admins.
 */
export function usePayoutState(): PayoutState | null {
  const { user } = useAuth();
  const pathname = usePathname();
  const [state, setState] = useState<PayoutState | null>(null);
  const earner = user && user.role !== "receiver" && user.role !== "admin" ? user.id : null;

  // Looked up again on each page, so it is right soon after registering; the answer is kept for a minute.
  useEffect(() => {
    if (earner == null) {
      setState(null);
      return;
    }
    let alive = true;
    getPayoutState()
      .then((next) => alive && setState(next))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [earner, pathname]);

  return state;
}
