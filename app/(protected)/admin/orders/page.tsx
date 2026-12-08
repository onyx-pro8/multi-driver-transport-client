"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AdminOrderTable, Pager } from "@/components/admin/adminUi";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listAdminOrders } from "@/lib/adminApi";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { AdminOrderList, AdminOrderView } from "@/types/admin";

const VIEWS: { view: AdminOrderView; label: string }[] = [
  { view: "all", label: "All" },
  { view: "open", label: "Open" },
  { view: "on_the_road", label: "On the road" },
  { view: "delivered", label: "Delivered" },
  { view: "closed", label: "Cancelled" },
  { view: "deleted", label: "Deleted" },
];

const EMPTY: Record<AdminOrderView, string> = {
  all: "No orders match.",
  open: "No open orders match.",
  on_the_road: "Nothing is on the road.",
  delivered: "No delivered orders match.",
  closed: "No cancelled orders match.",
  deleted: "No deleted orders. Deleted orders are cancelled and hidden from everyone but admins.",
};

export default function AdminOrdersPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="Orders" subtitle="View, change or delete">
        <AdminOrders />
      </DashboardShell>
    </RoleGuard>
  );
}

function AdminOrders() {
  const [data, setData] = useState<AdminOrderList | null>(null);
  const [view, setView] = useState<AdminOrderView>(() => {
    if (typeof window === "undefined") return "all";
    const asked = new URLSearchParams(window.location.search).get("view");
    return VIEWS.some((v) => v.view === asked) ? (asked as AdminOrderView) : "all";
  });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listAdminOrders({ q: query || undefined, view, page }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load orders", "error");
    } finally {
      setLoading(false);
    }
  }, [query, view, page]);

  useEffect(() => {
    void load();
  }, [load]);

  function choose(next: AdminOrderView) {
    setView(next);
    setPage(1);
    window.history.replaceState(null, "", next === "all" ? "/admin/orders" : `/admin/orders?view=${next}`);
  }

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {VIEWS.map((v) => (
            <ChoiceChip key={v.view} active={view === v.view} onClick={() => choose(v.view)}>
              {v.label}
              {data ? <span className="text-xs opacity-70">{data.view_counts[v.view]}</span> : null}
            </ChoiceChip>
          ))}
        </div>
        <form
          className="ml-auto flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery(search.trim());
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, PKG number, item or name"
              className="w-72 pl-9"
              aria-label="Search orders"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      <Card className={cn("transition-opacity", loading && data && "opacity-60")}>
        <CardContent className="p-0">
          <AdminOrderTable rows={data?.items ?? null} empty={EMPTY[view]} />
          {data ? <Pager page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
