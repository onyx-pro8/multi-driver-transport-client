"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Megaphone, PauseCircle, Pencil, Plus, Rocket, Search, ShoppingBasket } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductCover, ProductStatusPill } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { broadcastProduct, listMyProducts, setProductStatus } from "@/lib/mdtmsApi";
import {
  CATEGORY_LABELS,
  PRODUCT_STATUS_LABELS,
  PRODUCT_TEMPERATURE_LABELS,
  priceLabel,
  quantityLabel,
} from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import type { Product, ProductCounts, ProductStatus } from "@/types/mdtms";

const FILTERS: (ProductStatus | "all")[] = ["all", "published", "draft", "paused", "sold_out"];

export default function MyListingsPage() {
  return (
    <RoleGuard allow={["sender"]}>
      <DashboardShell title="My listings" subtitle="Items you sell to buyers">
        <MyListings />
      </DashboardShell>
    </RoleGuard>
  );
}

function MyListings() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [counts, setCounts] = useState<ProductCounts | null>(null);
  const [filter, setFilter] = useState<ProductStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await listMyProducts();
      setItems(data.items);
      setCounts(data.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your listings");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter(
      (p) => (filter === "all" || p.status === filter) && (!q || p.name.toLowerCase().includes(q)),
    );
  }, [items, filter, search]);

  async function run(product: Product, action: "publish" | "pause" | "share") {
    setBusyId(product.id);
    try {
      if (action === "share") {
        const result = await broadcastProduct(product.id);
        showToast(
          result.delivered_count > 0
            ? `Shared with ${result.delivered_count} Safe Zone Patrol user(s)`
            : result.note || "Shared, but nobody is in a zone near the pickup point yet",
          result.delivered_count > 0 ? "success" : "info",
        );
      } else {
        await setProductStatus(product.id, action);
        showToast(action === "publish" ? "Listing is on sale" : "Listing paused", "success");
      }
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Request failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <ChoiceChip key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : PRODUCT_STATUS_LABELS[f]}
              {counts ? <span className="text-xs opacity-70">{f === "all" ? counts.total : counts[f]}</span> : null}
            </ChoiceChip>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search listings"
              className="w-56 pl-9"
              aria-label="Search listings"
            />
          </div>
          <Link
            href="/listings/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Post item
          </Link>
        </div>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {items === null && !error ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : null}

      {items && items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBasket className="h-7 w-7" />
            </div>
            <p className="text-lg font-semibold">Post your first item</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Add photos, a price and where to collect it. When you publish, share it on Safe Zone Patrol so buyers
              nearby get a View product button.
            </p>
            <Link
              href="/listings/new"
              className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Post item
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {items && items.length > 0 && shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No listings match.</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <Card key={p.id} className="overflow-hidden">
            <Link href={`/listings/${p.id}`} className="block aspect-[16/10] overflow-hidden bg-muted">
              <ProductCover
                url={p.image_url}
                category={p.category}
                alt={p.name}
                sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw"
                fallbackLabel
              />
            </Link>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/listings/${p.id}`} className="block truncate font-semibold hover:underline">
                    {p.name || "Untitled item"}
                  </Link>
                  <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[p.category]}</p>
                </div>
                <ProductStatusPill status={p.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{priceLabel(p.price, p.unit)}</span>
                <span className="text-muted-foreground">· {quantityLabel(p.stock_qty, p.unit)} left</span>
                <TemperatureBadge temperature={p.temperature} label={PRODUCT_TEMPERATURE_LABELS[p.temperature]} />
              </div>
              {p.status === "draft" && p.missing_fields.length > 0 ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {p.missing_fields.length} thing(s) to fill in before publishing
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/listings/${p.id}`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
                {p.status === "draft" || p.status === "paused" ? (
                  <Button
                    size="sm"
                    onClick={() => run(p, "publish")}
                    disabled={busyId === p.id || p.missing_fields.length > 0}
                  >
                    <Rocket className="h-3.5 w-3.5" /> Publish
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => run(p, "pause")} disabled={busyId === p.id}>
                    <PauseCircle className="h-3.5 w-3.5" /> Pause
                  </Button>
                )}
                {p.status === "published" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => run(p, "share")}
                    disabled={busyId === p.id || !p.seller_on_szp}
                    title={p.seller_on_szp ? undefined : "Sign in with Safe Zone Patrol once to share"}
                  >
                    <Megaphone className="h-3.5 w-3.5" /> Share
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
