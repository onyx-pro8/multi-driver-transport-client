"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PayoutsPage } from "@/components/payouts/PayoutsPage";

/** Buyers may open it too: a notice can reach somebody who drives or sells as well, whatever role is in use. */
export default function PayoutsRoutePage() {
  return (
    <RoleGuard allow={["sender", "driver", "pitstop", "receiver"]}>
      <DashboardShell title="Payouts" subtitle="Your part of card payments, sent to your bank">
        <Suspense fallback={null}>
          <PayoutsPage />
        </Suspense>
      </DashboardShell>
    </RoleGuard>
  );
}
