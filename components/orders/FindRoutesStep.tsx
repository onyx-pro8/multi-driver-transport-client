"use client";

import { useState } from "react";
import { Route as RouteIcon, Search } from "lucide-react";
import { slotText } from "@/components/orders/BuyerOrderCard";
import { Button } from "@/components/ui/button";
import { requestOrderRoutes } from "@/lib/mdtmsApi";
import { showToast } from "@/lib/toast";
import type { Order } from "@/types";
import type { ExtensionAsk } from "@/types/inbox";

interface LastSearch {
  routes: number;
  waiting: number;
  extension: ExtensionAsk | null;
}

/**
 * Seller, on the Routes page: search for drivers who can carry the order in the
 * buyer's slot. Drivers without a set price are asked for one, and when no
 * route reaches the buyer, a driver next to the gap is asked to cover it. The
 * routes found are compared below it.
 */
export function FindRoutesStep({ order, onSearched }: { order: Order; onSearched?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState<LastSearch | null>(null);

  async function findRoutes() {
    setBusy(true);
    try {
      const result = await requestOrderRoutes(order.id);
      const routes = result.comparison.routes.length + (result.comparison.goods_routes?.length ?? 0);
      setSearch({ routes, waiting: result.cost_requests_waiting, extension: result.extension });
      onSearched?.();
      showToast(
        routes === 0
          ? result.extension?.status === "asked"
            ? `No driver route reaches the buyer yet. We asked ${result.extension.driver_name ?? "a nearby driver"} to cover the gap.`
            : "No driver route reaches the buyer yet."
          : result.cost_requests_sent > 0
            ? `Found ${routes} route${routes === 1 ? "" : "s"}. Asked ${result.cost_requests_sent} driver${result.cost_requests_sent === 1 ? "" : "s"} for a price.`
            : `Found ${routes} route${routes === 1 ? "" : "s"}.`,
        routes === 0 ? "info" : "success",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 text-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <RouteIcon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-muted-foreground">
          <p className="mb-0.5 font-semibold text-foreground">Find a route</p>
          <p>
            Search for drivers who carry {order.temperature ? `${order.temperature} ` : ""}goods of this size in the{" "}
            {slotText(order.delivery_slot).toLowerCase()} slot. Drivers without a set price are asked for one.
          </p>
          {search ? (
            <p className="mt-2 text-xs">
              Last search: {search.routes} route{search.routes === 1 ? "" : "s"}
              {search.waiting > 0 ? `, ${search.waiting} price${search.waiting === 1 ? "" : "s"} still to come from drivers` : ""}.
            </p>
          ) : null}
          {search && search.routes === 0 && search.extension ? (
            <p className="mt-2 rounded-lg bg-card px-3 py-2 text-xs text-foreground ring-1 ring-inset ring-border">
              {search.extension.status === "asked" || search.extension.status === "waiting"
                ? `No route reaches the buyer. ${search.extension.driver_name ?? "A driver next to the gap"} has been asked to extend their segment. You will get a notification when they answer.`
                : search.extension.status === "exhausted"
                  ? "No route reaches the buyer, and the drivers on both sides of the gap said no. Try again later or cancel the order."
                  : "No route reaches the buyer, and no driver is close enough to ask."}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void findRoutes()} disabled={busy}>
              <Search className="h-4 w-4" /> {busy ? "Searching…" : search ? "Search again" : "Find routes"}
            </Button>
          </div>
          <p className="mt-3 text-xs">Then pick a route below. Its drivers are asked to confirm.</p>
        </div>
      </div>
    </div>
  );
}
