"use client";

import { useEffect, useMemo, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { BuyerOrderCard } from "@/components/orders/BuyerOrderCard";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Card, CardContent } from "@/components/ui/card";
import { listOrders } from "@/lib/api";
import { money } from "@/lib/mdtmsLabels";
import { isOpenOrder } from "@/lib/orderJourney";
import type { Order } from "@/types";

type Tab = "orders" | "history";

export default function PurchasesPage() {
  return (
    <RoleGuard allow={["receiver"]}>
      <DashboardShell title="My purchases" subtitle="What you ordered and paid">
        <Purchases />
      </DashboardShell>
    </RoleGuard>
  );
}

function Purchases() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("orders");

  useEffect(() => {
    listOrders()
      .then(setOrders)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your orders"));
  }, []);

  const open = useMemo(() => (orders ?? []).filter(isOpenOrder), [orders]);
  const history = useMemo(() => (orders ?? []).filter((o) => !isOpenOrder(o)), [orders]);
  const spent = useMemo(
    () =>
      (orders ?? [])
        .filter((o) => o.tracking_status === "DELIVERED")
        .reduce((sum, o) => sum + (o.product?.goods_total ?? 0), 0),
    [orders],
  );
  const shown = tab === "orders" ? open : history;

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="On the way" value={String(open.length)} />
        <Stat label="Received" value={String(history.filter((o) => o.tracking_status === "DELIVERED").length)} />
        <Stat label="Spent on received items" value={money(spent)} />
      </div>

      <div className="flex gap-2">
        <ChoiceChip active={tab === "orders"} onClick={() => setTab("orders")}>
          My orders <span className="text-xs opacity-70">{open.length}</span>
        </ChoiceChip>
        <ChoiceChip active={tab === "history"} onClick={() => setTab("history")}>
          Purchase history <span className="text-xs opacity-70">{history.length}</span>
        </ChoiceChip>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {orders === null && !error ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : null}

      {orders && shown.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="font-semibold">{tab === "orders" ? "No open orders" : "Nothing here yet"}</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Open a product link from a seller&apos;s Safe Zone Patrol message to order it.
            </p>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-3">
        {shown.map((order) => (
          <BuyerOrderCard key={order.id} order={order} href={`/purchases/${order.id}`} />
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}
