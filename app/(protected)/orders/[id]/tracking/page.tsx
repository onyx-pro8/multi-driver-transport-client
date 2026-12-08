import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { OrderTrackingPage } from "@/components/orders/OrderTrackingPage";

interface Props {
  params: { id: string };
}

export default function OrderTrackingRoutePage({ params }: Props) {
  const orderId = Number(params.id);

  return (
    <RoleGuard allow={["sender", "receiver", "admin"]}>
      <DashboardShell
        title="Order tracking"
        subtitle="Where the package is, leg by leg"
      >
        {Number.isInteger(orderId) && orderId > 0 ? (
          <OrderTrackingPage orderId={orderId} />
        ) : (
          <p className="px-6 text-sm text-muted-foreground">Invalid order id.</p>
        )}
      </DashboardShell>
    </RoleGuard>
  );
}
