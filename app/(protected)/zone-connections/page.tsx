import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ZoneConnectionsPage } from "@/components/zone-connections/ZoneConnectionsPage";

export default function Page() {
  return (
    <RoleGuard allow={["driver", "admin"]}>
      <DashboardShell
        title="Zone connections"
        subtitle="Where driver zones meet for hand-overs"
      >
        <ZoneConnectionsPage />
      </DashboardShell>
    </RoleGuard>
  );
}
