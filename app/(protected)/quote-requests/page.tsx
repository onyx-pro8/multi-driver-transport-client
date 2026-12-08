"use client";

import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { QuoteRequestsPage } from "@/components/orders/QuoteRequestsPage";
import { useAuth } from "@/hooks/useAuth";

export default function QuoteRequestsRoutePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  return (
    <RoleGuard allow={["driver", "admin"]}>
      <DashboardShell
        title={isAdmin ? "Set prices" : "Quote requests"}
        subtitle={
          isAdmin
            ? "Price requests waiting for a quote"
            : "Price your legs of new routes"
        }
      >
        <QuoteRequestsPage />
      </DashboardShell>
    </RoleGuard>
  );
}
