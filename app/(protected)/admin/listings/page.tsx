"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PauseCircle, Pencil, Rocket, Search, Trash2 } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductCover, ProductStatusPill } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { adminListProducts, removeProduct, setProductStatus } from "@/lib/mdtmsApi";
import {
  CATEGORY_LABELS,
  PRODUCT_STATUS_LABELS,
  PRODUCT_TEMPERATURE_LABELS,
  priceLabel,
  quantityLabel,
} from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { formatDate } from "@/lib/utils";
import type { Product, ProductCounts, ProductStatus } from "@/types/mdtms";

const FILTERS: (ProductStatus | "")[] = ["", "published", "draft", "paused", "sold_out"];

export default function AdminListingsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="Listings" subtitle="Every seller's items">
        <AdminListings />
      </DashboardShell>
    </RoleGuard>
  );
}

function AdminListings() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [counts, setCounts] = useState<ProductCounts | null>(null);
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [showRemoved, setShowRemoved] = useState(false);
  const [sellerId, setSellerId] = useState<number | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    const id = Number(new URLSearchParams(window.location.search).get("seller"));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await adminListProducts({
        search: query,
        status,
        seller_id: sellerId,
        include_removed: showRemoved,
      });
      setItems(data.items);
      setCounts(data.counts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load listings", "error");
    }
  }, [query, status, sellerId, showRemoved]);

  useEffect(() => {
    load();
  }, [load]);

  function showSeller(id: number | undefined) {
    setSellerId(id);
    window.history.replaceState(null, "", id ? `/admin/listings?seller=${id}` : "/admin/listings");
  }

  async function act(product: Product, action: "publish" | "pause" | "remove") {
    if (action === "remove" && !window.confirm(`Remove "${product.name}"? Listings with orders are hidden, not deleted.`)) {
      return;
    }
    setBusyId(product.id);
    try {
      if (action === "remove") {
        const result = await removeProduct(product.id);
        showToast(result.removed === "hidden" ? "Listing hidden (it has orders)" : "Listing deleted", "success");
      } else {
        await setProductStatus(product.id, action);
        showToast(action === "publish" ? "Listing published" : "Listing paused", "success");
      }
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Request failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <ChoiceChip key={f || "all"} active={status === f} onClick={() => setStatus(f)}>
              {f ? PRODUCT_STATUS_LABELS[f] : "All"}
              {counts && !status ? (
                <span className="text-xs opacity-70">{f ? counts[f] : counts.total}</span>
              ) : null}
            </ChoiceChip>
          ))}
        </div>
        <form
          className="flex items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search);
          }}
        >
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Switch checked={showRemoved} onCheckedChange={setShowRemoved} aria-label="Show removed listings" />
            Removed
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Item, seller or email"
              className="w-64 pl-9"
              aria-label="Search listings"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      {sellerId ? (
        <p className="text-sm text-muted-foreground">
          Showing one seller.{" "}
          <button type="button" onClick={() => showSeller(undefined)} className="text-primary hover:underline">
            Show everyone
          </button>
        </p>
      ) : null}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-4 py-3 font-medium">Item</th>
                  <th className="px-4 py-3 font-medium">Seller</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Orders</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items === null ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                      Loading…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                      No listings match.
                    </td>
                  </tr>
                ) : (
                  items.map((p) => (
                    <tr key={p.id} className="border-b border-border/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                            <ProductCover url={p.image_url} category={p.category} alt="" className="[&_svg]:h-5 [&_svg]:w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{p.name || "Untitled item"}</p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              {CATEGORY_LABELS[p.category]}
                              <TemperatureBadge
                                temperature={p.temperature}
                                label={PRODUCT_TEMPERATURE_LABELS[p.temperature]}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p>{p.seller_company || p.seller_name}</p>
                        {sellerId !== p.seller_user_id ? (
                          <button
                            type="button"
                            onClick={() => showSeller(p.seller_user_id)}
                            className="text-xs text-primary hover:underline"
                          >
                            All from this seller
                          </button>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">{priceLabel(p.price, p.unit)}</td>
                      <td className="px-4 py-3">{quantityLabel(p.stock_qty, p.unit)}</td>
                      <td className="px-4 py-3">
                        {p.removed ? <span className="text-xs text-danger">Removed</span> : <ProductStatusPill status={p.status} />}
                      </td>
                      <td className="px-4 py-3">{p.order_count}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(p.updated_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/listings/${p.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          {!p.removed && (p.status === "draft" || p.status === "paused") ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => act(p, "publish")}
                              disabled={busyId === p.id || p.missing_fields.length > 0}
                              aria-label="Publish"
                              title={p.missing_fields.length ? "Missing fields" : "Publish"}
                            >
                              <Rocket className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {!p.removed && (p.status === "published" || p.status === "sold_out") ? (
                            <Button size="sm" variant="ghost" onClick={() => act(p, "pause")} disabled={busyId === p.id} aria-label="Pause">
                              <PauseCircle className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {!p.removed ? (
                            <Button size="sm" variant="ghost" onClick={() => act(p, "remove")} disabled={busyId === p.id} aria-label="Remove">
                              <Trash2 className="h-4 w-4 text-danger" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
