"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ProductForm } from "@/components/products/ProductForm";

export default function NewListingPage() {
  return (
    <RoleGuard allow={["sender"]}>
      <DashboardShell title="Post item" subtitle="Photos and details, then publish">
        <div className="px-4 pb-4 sm:px-6">
          <Link href="/listings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> My listings
          </Link>
        </div>
        <ProductForm product={null} />
      </DashboardShell>
    </RoleGuard>
  );
}
