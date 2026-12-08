import { Shield, Truck, Store, ShoppingBasket, Warehouse, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";

/**
 * Consistent visual treatment of the four user roles. Reused by the sidebar
 * header, top-bar user chip, and the Settings profile card so the colour
 * cues stay consistent everywhere a role label is rendered.
 */
const ROLE_META: Record<
  UserRole,
  { label: string; tone: string; icon: LucideIcon; tooltip: string }
> = {
  driver: {
    label: "Driver",
    tone:
      "bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20",
    icon: Truck,
    tooltip: "Defines a transport zone and carries packages for route segments.",
  },
  sender: {
    label: "Seller",
    tone:
      "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 border border-brand-600/20",
    icon: Store,
    tooltip: "Posts items and sends orders through the driver network.",
  },
  receiver: {
    label: "Buyer",
    tone:
      "bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20",
    icon: ShoppingBasket,
    tooltip: "Orders products and tracks deliveries.",
  },
  pitstop: {
    label: "Pit-Stop Provider",
    tone:
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20",
    icon: Warehouse,
    tooltip: "Offers storage boxes where drivers hand over packages.",
  },
  admin: {
    label: "System Admin",
    tone:
      "bg-charcoal/10 text-charcoal dark:bg-white/10 dark:text-white border border-charcoal/15 dark:border-white/15",
    icon: Shield,
    tooltip: "Full platform access.",
  },
};

interface RoleBadgeProps {
  role: UserRole;
  size?: "sm" | "md";
  withIcon?: boolean;
  className?: string;
}

export function RoleBadge({
  role,
  size = "sm",
  withIcon = true,
  className,
}: RoleBadgeProps) {
  const meta = ROLE_META[role];
  if (!meta) return null;
  const Icon = meta.icon;
  return (
    <span
      title={meta.tooltip}
      className={cn(
        "inline-flex items-center gap-1 font-medium rounded-full",
        size === "sm"
          ? "px-2 py-0.5 text-[11px]"
          : "px-2.5 py-1 text-xs",
        meta.tone,
        className
      )}
    >
      {withIcon && <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />}
      {meta.label}
    </span>
  );
}

export function roleLabel(role: UserRole): string {
  return ROLE_META[role]?.label ?? role;
}

export function roleIcon(role: UserRole): LucideIcon {
  return ROLE_META[role]?.icon ?? Shield;
}

export function roleDescription(role: UserRole): string {
  return ROLE_META[role]?.tooltip ?? "";
}
