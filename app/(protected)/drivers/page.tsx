import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { DriversPage } from "@/components/drivers/DriversPage";

export default function Page() {
  return (
    <RoleGuard allow={["sender", "receiver", "admin"]}>
      <DashboardShell
        title="Drivers"
        subtitle="Drivers you can follow and trust"
      >
        <DriversPage />
      </DashboardShell>
    </RoleGuard>
  );
}
