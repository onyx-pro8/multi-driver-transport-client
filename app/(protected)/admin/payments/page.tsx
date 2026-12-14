"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PaymentsMoney } from "@/components/admin/PaymentsMoney";
import { PaymentsPeople } from "@/components/admin/PaymentsPeople";
import { PaymentsSetup } from "@/components/admin/PaymentsSetup";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "money", label: "Money", Content: PaymentsMoney },
  { key: "people", label: "People", Content: PaymentsPeople },
  { key: "setup", label: "Setup", Content: PaymentsSetup },
];

export default function AdminPaymentsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="Payments" subtitle="Card payments, the people who are paid, and the rules">
        <Suspense fallback={null}>
          <PaymentTabs />
        </Suspense>
      </DashboardShell>
    </RoleGuard>
  );
}

/** The tab is in the address, so that notices and lists can point at one. */
function PaymentTabs() {
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const { key: tab, Content } = TABS.find((t) => t.key === asked) ?? TABS[0];

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap gap-1 border-b border-border" role="tablist" aria-label="Payments">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => router.replace(t.key === "money" ? "/admin/payments" : `/admin/payments?tab=${t.key}`, { scroll: false })}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Content />
    </div>
  );
}
