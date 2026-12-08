"use client";

import type { Order } from "@/types";
import {
  PACKAGE_TYPE_LABELS,
  formatPackageDimensions,
  rollupOrderTotalsFromPackages,
  type OrderPackageEntry,
  type PackageType,
} from "@/lib/pricing";
import {
  PAYMENT_PACKAGE_TYPE_LABELS,
  defaultPaymentPackageEntry,
  formatPaymentPackageDimensions,
  type PaymentPackageEntry,
  type PaymentPackageType,
} from "@/lib/paymentPackages";
import { isPffPaymentMethod } from "@/lib/paymentFlow";

function resolvePackages(order: Pick<Order, "package_type" | "packages" | "weight_lbs" | "package_length" | "package_width" | "package_height">): OrderPackageEntry[] {
  if (order.packages?.length) {
    return order.packages;
  }
  if (
    order.package_type != null &&
    order.weight_lbs != null &&
    order.package_length != null &&
    order.package_width != null &&
    order.package_height != null
  ) {
    return [
      {
        package_type: order.package_type,
        weight_lbs: order.weight_lbs,
        package_length: order.package_length,
        package_width: order.package_width,
        package_height: order.package_height,
      },
    ];
  }
  return [];
}

export function OrderPackageSummary({
  order,
}: {
  order: Pick<
    Order,
    | "package_type"
    | "packages"
    | "package_factor"
    | "weight_lbs"
    | "package_length"
    | "package_width"
    | "package_height"
    | "dimensions"
    | "package_description"
  > & {
    payment_method?: string | null;
    payment_packages?: PaymentPackageEntry[];
  };
}) {
  const packages = resolvePackages(order);
  const isPff = isPffPaymentMethod(order.payment_method);
  const paymentPackages: PaymentPackageEntry[] =
    isPff && order.payment_packages?.length
      ? order.payment_packages
      : isPff
        ? [defaultPaymentPackageEntry()]
        : [];
  const totals =
    packages.length > 0
      ? rollupOrderTotalsFromPackages(packages)
      : {
          weight_lbs: order.weight_lbs,
          dimensions: order.dimensions || "—",
        };

  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <PackageStat label="Packages" value={packages.length ? String(packages.length) : "—"} />
        <PackageStat label="Total weight" value={totals.weight_lbs != null ? `${totals.weight_lbs} lb` : "—"} />
        <PackageStat label="Package factor" value={order.package_factor != null ? String(order.package_factor) : "—"} />
      </div>

      {packages.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Goods packages</p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {packages.map((pkg, index) => (
              <li key={index} className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{PACKAGE_TYPE_LABELS[pkg.package_type as PackageType]}</span>
                  <span className="block text-xs text-muted-foreground">
                    {pkg.weight_lbs} lb · {formatPackageDimensions(pkg)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="text-muted-foreground">Package details not set</p>
      )}

      {paymentPackages.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-violet-700 dark:text-violet-300">
            Payment packages (PFF)
          </p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {paymentPackages.map((pkg, index) => (
              <li
                key={`payment-${index}`}
                className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/5 px-3 py-2.5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-700 dark:text-violet-300">
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">
                    {PAYMENT_PACKAGE_TYPE_LABELS[pkg.payment_type as PaymentPackageType]}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {pkg.description} · {pkg.weight_lbs} lb · {formatPaymentPackageDimensions(pkg)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {order.package_description ? (
        <div className="rounded-xl bg-muted/50 px-3 py-2.5">
          <p className="text-xs text-muted-foreground">Description</p>
          <p className="mt-0.5 whitespace-pre-wrap">{order.package_description}</p>
        </div>
      ) : null}
    </div>
  );
}

function PackageStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold">{value}</p>
    </div>
  );
}
