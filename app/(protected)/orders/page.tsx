import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { OrdersPage } from "@/components/orders/OrdersPage";

export default function Page() {
  return (
    <RoleGuard allow={["sender", "receiver", "admin"]}>
      <DashboardShell
        title="Orders"
        subtitle="Orders and their delivery status"
      >
        <OrdersPage />
      </DashboardShell>
    </RoleGuard>
  );
}
