import type { UserRole } from "@/types/auth";
import {
  Boxes,
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Home,
  Landmark,
  Map,
  MapPin,
  Navigation,
  MessageSquareReply,
  Network,
  Package,
  PackageCheck,
  Route,
  Settings,
  Shapes,
  ShoppingBag,
  ShoppingBasket,
  SlidersHorizontal,
  Star,
  Truck,
  Users,
  Wallet,
  Warehouse,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: UserRole[];
  activePrefixes?: string[];
  /** Only shown while this part of MDTMS is in use. */
  feature?: NavFeature;
}

export type NavFeature = "payouts";

export interface NavSection {
  heading?: string;
  roles?: UserRole[];
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: Home,
        roles: ["driver", "sender", "receiver", "pitstop", "admin"],
      },
      {
        label: "Track deliveries",
        href: "/track",
        icon: Navigation,
        roles: ["driver", "sender", "receiver", "admin"],
      },
      {
        label: "Earnings",
        href: "/earnings",
        icon: Wallet,
        roles: ["driver", "sender", "pitstop", "admin"],
      },
      {
        label: "Payouts",
        href: "/payouts",
        icon: Landmark,
        roles: ["driver", "sender", "pitstop"],
        feature: "payouts",
      },
    ],
  },
  {
    heading: "Admin",
    roles: ["admin"],
    items: [
      { label: "Users", href: "/admin/users", icon: Users, roles: ["admin"] },
      {
        label: "Orders",
        href: "/admin/orders",
        icon: Package,
        roles: ["admin"],
        activePrefixes: ["/orders/"],
      },
      { label: "Payments", href: "/admin/payments", icon: CreditCard, roles: ["admin"] },
      { label: "System settings", href: "/admin/settings", icon: SlidersHorizontal, roles: ["admin"] },
    ],
  },
  {
    heading: "Shipments",
    roles: ["driver"],
    items: [
      {
        label: "Response",
        href: "/inbox",
        icon: MessageSquareReply,
        roles: ["driver"],
      },
      {
        label: "My shipments",
        href: "/transporter/confirmations",
        icon: CheckCircle2,
        roles: ["driver"],
        activePrefixes: ["/confirmations/order/"],
      },
      { label: "My ratings", href: "/ratings", icon: Star, roles: ["driver"] },
    ],
  },
  {
    heading: "Pit-Stop",
    roles: ["pitstop"],
    items: [
      {
        label: "Packages",
        href: "/pitstop/packages",
        icon: PackageCheck,
        roles: ["pitstop"],
      },
      {
        label: "My storage",
        href: "/pitstop",
        icon: Warehouse,
        roles: ["pitstop"],
      },
      { label: "Find Pit-Stop", href: "/find-pitstop", icon: MapPin, roles: ["pitstop"] },
      { label: "My ratings", href: "/ratings", icon: Star, roles: ["pitstop"] },
    ],
  },
  {
    heading: "Selling",
    roles: ["sender"],
    items: [
      { label: "My listings", href: "/listings", icon: ShoppingBasket, roles: ["sender"] },
    ],
  },
  {
    heading: "Buying",
    roles: ["receiver"],
    items: [
      { label: "My purchases", href: "/purchases", icon: ShoppingBag, roles: ["receiver"] },
    ],
  },
  {
    heading: "Workspace",
    roles: ["sender", "receiver"],
    items: [
      { label: "Orders", href: "/orders", icon: Package, roles: ["sender", "receiver"] },
      { label: "Routes", href: "/routes", icon: Route, roles: ["sender", "receiver"] },
    ],
  },
  {
    heading: "Operations",
    roles: ["admin"],
    items: [
      {
        label: "Shipments",
        href: "/transporter/confirmations",
        icon: CheckCircle2,
        roles: ["admin"],
        activePrefixes: ["/confirmations/order/"],
      },
      { label: "Set prices", href: "/quote-requests", icon: DollarSign, roles: ["admin"] },
      { label: "Pit-Stop storage", href: "/admin/pitstops", icon: Warehouse, roles: ["admin"] },
      { label: "Listings", href: "/admin/listings", icon: ShoppingBasket, roles: ["admin"] },
      { label: "Routes", href: "/routes", icon: Route, roles: ["admin"] },
    ],
  },
  {
    heading: "Zone setup",
    roles: ["driver"],
    items: [
      { label: "Driver zones", href: "/driver-zones", icon: Shapes, roles: ["driver"] },
      { label: "Find Pit-Stop", href: "/find-pitstop", icon: MapPin, roles: ["driver"] },
      { label: "Company", href: "/company", icon: Building2, roles: ["driver"] },
      { label: "Map view", href: "/map-view", icon: Map, roles: ["driver"] },
      { label: "Zone connections", href: "/zone-connections", icon: Workflow, roles: ["driver"] },
      { label: "Zone graph", href: "/driver-zone-graph", icon: Network, roles: ["driver"] },
      { label: "Cells", href: "/h3-cells", icon: Boxes, roles: ["driver"] },
    ],
  },
  {
    heading: "Geospatial",
    roles: ["sender", "receiver"],
    items: [
      { label: "Map view", href: "/map-view", icon: Map, roles: ["sender", "receiver"] },
      { label: "Drivers", href: "/drivers", icon: Truck, roles: ["sender", "receiver"] },
      { label: "Find Pit-Stop", href: "/find-pitstop", icon: MapPin, roles: ["sender"] },
    ],
  },
  {
    heading: "Zone tools",
    roles: ["admin"],
    items: [
      { label: "Driver zones", href: "/driver-zones", icon: Shapes, roles: ["admin"] },
      { label: "Map view", href: "/map-view", icon: Map, roles: ["admin"] },
      { label: "Zone connections", href: "/zone-connections", icon: Workflow, roles: ["admin"] },
      { label: "Zone graph", href: "/driver-zone-graph", icon: Network, roles: ["admin"] },
      { label: "Cells", href: "/h3-cells", icon: Boxes, roles: ["admin"] },
      { label: "Drivers", href: "/drivers", icon: Truck, roles: ["admin"] },
    ],
  },
  {
    heading: "Account",
    items: [
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        roles: ["driver", "sender", "receiver", "pitstop", "admin"],
      },
    ],
  },
];

export function getNavSectionsForRole(role: UserRole, features: NavFeature[] = []): NavSection[] {
  const sections: NavSection[] = [];
  for (const section of NAV_SECTIONS) {
    if (section.roles && !section.roles.includes(role)) {
      continue;
    }
    const items = section.items.filter(
      (item) => item.roles.includes(role) && (!item.feature || features.includes(item.feature)),
    );
    if (items.length === 0) continue;
    sections.push({ heading: section.heading, items });
  }
  return sections;
}

/**
 * Whether a menu item is the current page. When another item matches the path
 * more closely (Packages at /pitstop/packages over My storage at /pitstop),
 * only that one is active.
 */
export function isNavItemActive(pathname: string, item: NavItem, siblings: NavItem[] = []): boolean {
  const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  if (matches(item.href)) {
    return !siblings.some((other) => other.href.length > item.href.length && other.href.startsWith(`${item.href}/`) && matches(other.href));
  }
  return (item.activePrefixes ?? []).some((prefix) => pathname.startsWith(prefix));
}
