"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ProductForm } from "@/components/products/ProductForm";
import { useAuth } from "@/hooks/useAuth";
import { getProduct } from "@/lib/mdtmsApi";
import type { Product } from "@/types/mdtms";

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setError("Listing not found");
      return;
    }
    getProduct(id)
      .then(setProduct)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the listing"));
  }, [id]);

  const back = user?.role === "admin" ? { href: "/admin/listings", label: "All listings" } : { href: "/listings", label: "My listings" };

  return (
    <RoleGuard allow={["sender", "admin"]}>
      <DashboardShell
        title={product?.name || "Listing"}
        subtitle={product ? `${product.seller_company || product.seller_name} · listing #${product.id}` : "Loading…"}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-4 sm:px-6">
          <Link href={back.href} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> {back.label}
          </Link>
          {product && product.status !== "draft" ? (
            <Link
              href={`/p/${product.id}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              See what buyers see <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {product ? <ProductForm key={product.id} product={product} onChanged={setProduct} /> : null}
        {!product && !error ? <div className="mx-6 h-96 animate-pulse rounded-2xl bg-muted" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}
