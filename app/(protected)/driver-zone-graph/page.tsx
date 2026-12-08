import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { DriverZoneGraphPage } from "@/components/driver-zone-graph/DriverZoneGraphPage";

export default function Page() {
  return (
    <RoleGuard allow={["driver", "admin"]}>
      <DashboardShell
        title="Zone graph"
        subtitle="How driver zones connect"
      >
        <DriverZoneGraphPage />
      </DashboardShell>
    </RoleGuard>
  );
}
