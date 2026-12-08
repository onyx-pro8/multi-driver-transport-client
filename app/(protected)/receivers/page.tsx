import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ReceiversPage } from "@/components/receivers/ReceiversPage";

export default function Page() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell
        title="Buyers"
        subtitle="Buyers you can send orders to"
      >
        <ReceiversPage />
      </DashboardShell>
    </RoleGuard>
  );
}
