"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Loader2,
  Map as MapIcon,
  CalendarClock,
  MapPin,
  Navigation,
  Package,
  Route as RouteIcon,
  Shapes,
  Truck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { confirmSegment, getOrderById, rejectSegment, updateSegmentLegStatus } from "@/lib/api";
import {
  canSegmentMarkInTransit,
  canSegmentMarkPickedUp,
  pffHandoffRoleLabel,
  pffLegPhaseLabel,
  segmentActionBlockedReason,
  SEGMENT_LEG_LABELS,
} from "@/lib/trackingActions";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import type {
  Order,
  RouteConfirmationStatus,
  SegmentCostStatus,
  TransporterConfirmationItem,
} from "@/types";
import { RouteStatusBadge } from "@/components/orders/RouteStatusBadge";
import { OrderProgressBar } from "@/components/orders/SegmentTimeline";
import { ScheduleInactiveNotice } from "@/components/orders/ScheduleInactiveNotice";
import { RejectSegmentDialog } from "@/components/orders/RejectSegmentDialog";
import { DeliveryCodeEntry } from "@/components/payments/DeliveryCode";
import { OrderDetailModal } from "@/components/orders/OrderDetailModal";
import { ProductCover } from "@/components/products/productUi";
import { StatusPill, trackingStatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { OrderFact } from "@/components/orders/OrderJourneySteps";
import { capitalize } from "@/components/orders/ShipmentCards";
import type { ProductCategory } from "@/types/mdtms";
import { PACKAGE_TYPE_LABELS } from "@/lib/pricing";
import {
  defaultPaymentPackageEntry,
  formatPaymentPackageDimensions,
  PAYMENT_PACKAGE_TYPE_LABELS,
  type PaymentPackageEntry,
  type PaymentPackageType,
} from "@/lib/paymentPackages";

const ConfirmationSegmentMap = dynamic(
  () =>
    import("@/components/orders/ConfirmationSegmentMap").then((m) => m.ConfirmationSegmentMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[320px] items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading map…
      </div>
    ),
  },
);

const SEGMENT_COST_LABEL: Record<SegmentCostStatus, string> = {
  calculated: "Calculated",
  manual: "Quoted",
  missing: "Cost not set",
  requested: "Quote pending",
};

function transporterSegmentCostLabel(item: TransporterConfirmationItem): string {
  if (item.final_cost != null) {
    return formatCurrency(item.final_cost, item.currency);
  }
  return SEGMENT_COST_LABEL[item.cost_status] ?? "Cost unavailable";
}

function transporterSegmentCostTotal(items: TransporterConfirmationItem[]): string | null {
  const priced = items.filter((i) => i.final_cost != null);
  if (priced.length === 0) return null;
  const total = priced.reduce((sum, i) => sum + (i.final_cost ?? 0), 0);
  return formatCurrency(total, priced[0].currency);
}

function formatDistanceKm(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString()} km`;
}

function transporterDistanceTotalKm(items: TransporterConfirmationItem[]): number | null {
  const distances = items
    .map((item) => item.distance_km)
    .filter((value): value is number => value != null && Number.isFinite(value));
  if (distances.length === 0) return null;
  return Math.round(distances.reduce((sum, value) => sum + value, 0) * 100) / 100;
}

function formatShipmentPackageSummary(
  item: TransporterConfirmationItem | undefined,
): string | null {
  if (!item) return null;
  const parts: string[] = [];
  if (item.package_type) {
    const label =
      PACKAGE_TYPE_LABELS[item.package_type as keyof typeof PACKAGE_TYPE_LABELS] ??
      item.package_type.replace(/_/g, " ");
    parts.push(label);
  }
  if (item.package_weight_lbs != null) {
    parts.push(`${item.package_weight_lbs} lb`);
  }
  if (item.package_dimensions_in) {
    parts.push(item.package_dimensions_in);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function formatPaymentPackagesSummary(packages: PaymentPackageEntry[]): string | null {
  if (packages.length === 0) return null;
  return packages
    .map((pkg, index) => {
      const typeLabel =
        PAYMENT_PACKAGE_TYPE_LABELS[pkg.payment_type as PaymentPackageType] ?? pkg.payment_type;
      const dims = formatPaymentPackageDimensions(pkg);
      const label = packages.length > 1 ? `Payment ${index + 1}` : "Payment";
      return `${label}: ${typeLabel} · ${pkg.description} · ${pkg.weight_lbs} lb · ${dims}`;
    })
    .join(" | ");
}

/** What this leg carries: the payment packages on a PFF payment leg, otherwise the goods. */
function segmentPackageText(item: TransporterConfirmationItem): string {
  if (item.leg_phase === "payment") {
    const packages =
      item.payment_packages && item.payment_packages.length > 0
        ? item.payment_packages
        : [defaultPaymentPackageEntry()];
    return formatPaymentPackagesSummary(packages) ?? "—";
  }
  return formatShipmentPackageSummary(item) ?? "Not given yet. Ask the seller if you need it to quote.";
}

/** The status shown on a shipment: what the driver must do, or where the delivery is. */
function groupPill(group: OrderGroup): { tone: StatusTone; label: string } {
  const first = group.items[0];
  if (!group.actionable) return { tone: "danger", label: group.rejectedCount > 0 ? "Rejected" : "Previous route" };
  if (group.pendingCount > 0) return { tone: "waiting", label: "Waiting for you" };
  if (first?.route_selection_status === "confirmed") return trackingStatusPill(first.order_tracking_status);
  return { tone: "neutral", label: "Accepted" };
}

function GroupThumb({ group, className }: { group: OrderGroup; className?: string }) {
  return (
    <div className={cn("h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted", className)}>
      <ProductCover
        url={group.image_url}
        category={(group.category ?? "miscellaneous") as ProductCategory}
        alt=""
        sizes="64px"
      />
    </div>
  );
}

function SegmentAvailabilityBadge({ item }: { item: TransporterConfirmationItem }) {
  if (item.zone_schedule_active === false) {
    return (
      <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs text-sky-950 dark:text-sky-100 space-y-1">
        <p className="font-medium flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          Not available now
        </p>
        {item.zone_schedule_inactive_reason ? (
          <p className="font-medium">{item.zone_schedule_inactive_reason}</p>
        ) : (
          <p>Your zone is outside operating hours.</p>
        )}
        {item.zone_schedule_summary ? (
          <p className="text-muted-foreground">When open: {item.zone_schedule_summary}</p>
        ) : null}
      </div>
    );
  }

  if (item.zone_schedule_active === true && item.zone_schedule_summary) {
    return (
      <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        Available now · {item.zone_schedule_summary}
      </p>
    );
  }

  return null;
}

/** Current selection that still needs action or is in progress — not rejected/superseded. */
export function isActiveTransporterConfirmation(
  item: TransporterConfirmationItem,
): boolean {
  if (item.status === "rejected") return false;
  if (!item.is_current_selection) return false;
  if (item.route_selection_status == null || item.route_selection_status === "rejected") {
    return false;
  }
  return true;
}

interface OrderGroup {
  key: string;
  order_id: number;
  route_id: number | null;
  /** Distinct route labels in this order (e.g. "Payment route 1", "Goods route 1"). */
  route_labels: string[];
  sender_name: string | null;
  receiver_name: string | null;
  product_name: string | null;
  image_url: string | null;
  category: string | null;
  transporters: string[];
  sender_address: string;
  destination_address: string;
  items: TransporterConfirmationItem[];
  pendingCount: number;
  acceptedCount: number;
  rejectedCount: number;
  schedule_inactive_zones: TransporterConfirmationItem["schedule_inactive_zones"];
  route_is_complete: boolean;
  /** False for rejected / superseded history cards (read-only). */
  actionable: boolean;
}

function buildGroups(
  items: TransporterConfirmationItem[],
  options: { actionable: boolean; groupByRoute: boolean },
): OrderGroup[] {
  const map = new Map<string, OrderGroup>();
  const inactiveZoneKeys = new Map<string, Set<number>>();

  for (const item of items) {
    const key = options.groupByRoute
      ? `history-${item.order_id}-${item.route_id}`
      : `active-${item.order_id}`;
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        order_id: item.order_id,
        route_id: options.groupByRoute ? item.route_id : null,
        route_labels: [],
        sender_name: item.sender_name ?? null,
        receiver_name: item.receiver_name ?? null,
        product_name: item.product_name ?? null,
        image_url: item.image_url ?? null,
        category: item.category ?? null,
        transporters: [],
        sender_address: item.sender_address,
        destination_address: item.destination_address,
        items: [],
        pendingCount: 0,
        acceptedCount: 0,
        rejectedCount: 0,
        schedule_inactive_zones: [],
        route_is_complete: true,
        actionable: options.actionable,
      };
      map.set(key, group);
      inactiveZoneKeys.set(key, new Set());
    }
    group.items.push(item);
    if (!group.route_labels.includes(item.route_label)) {
      group.route_labels.push(item.route_label);
    }
    for (const transporter of item.transporters ?? []) {
      if (!group.transporters.includes(transporter)) {
        group.transporters.push(transporter);
      }
    }
    if (item.status === "pending") group.pendingCount += 1;
    else if (item.status === "accepted") group.acceptedCount += 1;
    else if (item.status === "rejected") group.rejectedCount += 1;
    if (item.route_is_complete === false) group.route_is_complete = false;
    const seen = inactiveZoneKeys.get(key)!;
    for (const zone of item.schedule_inactive_zones ?? []) {
      if (!seen.has(zone.zone_id)) {
        seen.add(zone.zone_id);
        (group.schedule_inactive_zones ??= []).push(zone);
      }
    }
  }

  const groups = Array.from(map.values());
  groups.forEach((group) => {
    group.route_labels.sort((a, b) => a.localeCompare(b));
  });
  return groups.sort(
    (a, b) => b.pendingCount - a.pendingCount || b.order_id - a.order_id,
  );
}

/** Order payment/goods legs before standard segments, then by segment index. */
function legRank(item: TransporterConfirmationItem): number {
  if (item.leg_phase === "payment") return 0;
  if (item.leg_phase === "goods") return 1;
  return 2;
}

function sortOrderSegments(
  a: TransporterConfirmationItem,
  b: TransporterConfirmationItem,
): number {
  return (
    legRank(a) - legRank(b) ||
    a.route_label.localeCompare(b.route_label) ||
    a.segment_index - b.segment_index
  );
}

interface ConfirmationPanelProps {
  items: TransporterConfirmationItem[];
  onUpdated?: () => void | Promise<void>;
  onPatchItem?: (segmentId: number, patch: Partial<TransporterConfirmationItem>) => void;
  onMessage?: (text: string, type?: "success" | "error") => void;
}

export function ConfirmationPanel({ items, onUpdated, onPatchItem, onMessage }: ConfirmationPanelProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  const [legUpdatingId, setLegUpdatingId] = useState<number | null>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailSegmentIds, setDetailSegmentIds] = useState<number[]>([]);
  const [detailLoadingId, setDetailLoadingId] = useState<number | null>(null);

  const { activeGroups, historyGroups } = useMemo(() => {
    const activeItems = items.filter(isActiveTransporterConfirmation);
    const historyItems = items.filter((item) => !isActiveTransporterConfirmation(item));
    return {
      activeGroups: buildGroups(activeItems, { actionable: true, groupByRoute: false }),
      historyGroups: buildGroups(historyItems, { actionable: false, groupByRoute: true }),
    };
  }, [items]);

  const selectedGroup = useMemo(
    () =>
      [...activeGroups, ...historyGroups].find((g) => g.key === selectedKey) ?? null,
    [activeGroups, historyGroups, selectedKey],
  );

  const totalPending = items.filter(
    (i) => isActiveTransporterConfirmation(i) && i.status === "pending",
  ).length;

  async function openOrderDetail(orderId: number, segmentIds: number[]) {
    setDetailLoadingId(orderId);
    setDetailSegmentIds(segmentIds);
    try {
      const order = await getOrderById(orderId);
      setDetailOrder(order);
      setDetailOpen(true);
    } catch (err) {
      onMessage?.(err instanceof Error ? err.message : "Failed to load order details", "error");
    } finally {
      setDetailLoadingId(null);
    }
  }

  function OrderDetailsButton({
    orderId,
    segmentIds,
    className,
  }: {
    orderId: number;
    segmentIds: number[];
    className?: string;
  }) {
    const loading = detailLoadingId === orderId;
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        disabled={loading}
        onClick={(e) => {
          e.stopPropagation();
          void openOrderDetail(orderId, segmentIds);
        }}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Package className="h-4 w-4" />
        )}
        Details
      </Button>
    );
  }

  async function handleAccept(segmentId: number) {
    setActingId(segmentId);
    try {
      await confirmSegment(segmentId);
      onPatchItem?.(segmentId, { status: "accepted" });
      onMessage?.("Segment accepted.");
      onUpdated?.();
    } catch (err) {
      onMessage?.(err instanceof Error ? err.message : "Failed to accept", "error");
    } finally {
      setActingId(null);
    }
  }

  async function handleReject(segmentId: number, reason: string) {
    setActingId(segmentId);
    try {
      await rejectSegment(segmentId, reason);
      onPatchItem?.(segmentId, {
        status: "rejected",
        rejection_reason: reason.trim() || null,
      });
      onMessage?.("Segment rejected.");
      setRejectingId(null);
      onUpdated?.();
    } catch (err) {
      onMessage?.(err instanceof Error ? err.message : "Failed to reject", "error");
      throw err;
    } finally {
      setActingId(null);
    }
  }

  async function handleSegmentLegAction(
    segmentId: number,
    legStatus: "picked_up" | "in_transit"
  ) {
    setLegUpdatingId(segmentId);
    try {
      await updateSegmentLegStatus(segmentId, legStatus);
      onPatchItem?.(segmentId, { leg_status: legStatus });
      onMessage?.(
        legStatus === "picked_up"
          ? "Segment marked as picked up."
          : "Segment marked as in transit."
      );
      await onUpdated?.();
    } catch (err) {
      onMessage?.(err instanceof Error ? err.message : "Failed to update segment status", "error");
    } finally {
      setLegUpdatingId(null);
    }
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No segment confirmation requests assigned to you.
        </CardContent>
      </Card>
    );
  }

  if (selectedGroup) {
    const trackingItem = selectedGroup.items[0];
    const hasRouteAvailabilityIssue =
      !selectedGroup.route_is_complete ||
      (selectedGroup.schedule_inactive_zones?.length ?? 0) > 0;
    const rejectingItem =
      selectedGroup.items.find((i) => i.segment_id === rejectingId) ?? null;
    const mySegmentIds = selectedGroup.items.map((i) => i.segment_id);
    const selectedPill = groupPill(selectedGroup);
    const selectedFee = transporterSegmentCostTotal(selectedGroup.items);

    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={() => {
            setSelectedKey(null);
            setRejectingId(null);
          }}
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to shipments
        </Button>

        <Card>
          <CardContent className="flex flex-wrap items-start gap-4 p-5">
            <GroupThumb group={selectedGroup} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-semibold">
                  {selectedGroup.product_name ?? `Order #${selectedGroup.order_id}`}
                </p>
                <StatusPill tone={selectedPill.tone} dot>
                  {selectedPill.label}
                </StatusPill>
              </div>
              <p className="text-sm text-muted-foreground">
                Order #{selectedGroup.order_id}
                {selectedGroup.route_labels.length > 0 ? ` · ${selectedGroup.route_labels.join(" · ")}` : ""}
                {" · "}
                {selectedGroup.sender_name || "Seller"} → {selectedGroup.receiver_name || "Buyer"}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <OrderFact
                  icon={MapPin}
                  label="From → to"
                  value={`${selectedGroup.sender_address || "—"} → ${selectedGroup.destination_address || "—"}`}
                />
                <OrderFact
                  icon={Truck}
                  label="Drivers"
                  value={selectedGroup.transporters.length > 0 ? selectedGroup.transporters.join(", ") : "—"}
                />
                <OrderFact
                  icon={RouteIcon}
                  label="Distance"
                  value={formatDistanceKm(transporterDistanceTotalKm(selectedGroup.items))}
                />
                <OrderFact icon={Package} label="Package" value={segmentPackageText(trackingItem)} />
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                {selectedGroup.pendingCount} waiting for you · {selectedGroup.acceptedCount} accepted ·{" "}
                {selectedGroup.rejectedCount} rejected
                {selectedGroup.actionable &&
                trackingItem.route_selection_status === "confirmed" &&
                !trackingItem.pickup_ready_at
                  ? trackingItem.card?.waiting
                    ? " · Waiting for the buyer's card payment"
                    : " · Waiting for the seller to mark the pickup ready"
                  : ""}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              {selectedFee ? (
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Your fee</p>
                  <p className="text-lg font-bold">{selectedFee}</p>
                </div>
              ) : null}
              <OrderDetailsButton orderId={selectedGroup.order_id} segmentIds={mySegmentIds} />
            </div>
          </CardContent>
        </Card>

        {!selectedGroup.actionable && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-950 dark:text-red-100">
            <p className="font-medium">This route is no longer active</p>
            <p className="text-xs mt-1 opacity-90">
              It was rejected or replaced by a new route selection. No action is needed here —
              check Active requests if you have a new segment on this shipment.
            </p>
          </div>
        )}

        {selectedGroup.actionable && hasRouteAvailabilityIssue && (
          <div className="space-y-3">
            {!selectedGroup.route_is_complete && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
                <p className="font-medium">Route may be incomplete</p>
                <p className="text-xs mt-1 opacity-90">
                  This path may not fully connect pickup to destination. Accept your segment
                  only if you can cover your leg when the route is active.
                </p>
              </div>
            )}
            {(selectedGroup.schedule_inactive_zones?.length ?? 0) > 0 && (
              <ScheduleInactiveNotice zones={selectedGroup.schedule_inactive_zones ?? []} />
            )}
          </div>
        )}

        <div>
          <h3 className="text-sm font-semibold mb-1">Your legs</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Accept or reject each leg, then mark it picked up and in transit. Prices are view-only here; set them on{" "}
            <Link href="/quote-requests" className="text-primary hover:underline font-medium">
              Set prices
            </Link>
            .
          </p>
          <div className="space-y-3">
            {[...selectedGroup.items]
              .sort(sortOrderSegments)
              .map((item) => (
                <SegmentCard
                  key={item.confirmation_id}
                  item={item}
                  readOnly={!selectedGroup.actionable}
                  actingId={actingId}
                  legUpdatingId={legUpdatingId}
                  onAccept={handleAccept}
                  onSegmentLegAction={handleSegmentLegAction}
                  onOpenReject={setRejectingId}
                  onDelivered={() => void onUpdated?.()}
                />
              ))}
          </div>
        </div>

        <RejectSegmentDialog
          open={rejectingId != null}
          segmentLabel={
            rejectingItem
              ? `Segment ${rejectingItem.segment_index + 1}: ${rejectingItem.from_label} → ${rejectingItem.to_label}`
              : "this segment"
          }
          submitting={actingId != null && actingId === rejectingId}
          onClose={() => {
            if (actingId == null) setRejectingId(null);
          }}
          onConfirm={async (reason) => {
            if (rejectingId == null) return;
            await handleReject(rejectingId, reason);
          }}
        />

        <OrderDetailModal
          open={detailOpen && detailOrder != null}
          order={detailOrder}
          canEditPackage={false}
          viewerRole="driver"
          highlightSegmentIds={detailSegmentIds}
          counterpartyLabel={
            detailOrder
              ? `${detailOrder.sender_name || "Seller"} → ${detailOrder.receiver_name || "Buyer"}`
              : ""
          }
          onClose={() => {
            setDetailOpen(false);
            setDetailOrder(null);
          }}
          onMessage={onMessage}
        />
      </div>
    );
  }

  function renderGroupCard(group: OrderGroup) {
    const segmentCostTotal = transporterSegmentCostTotal(group.items);
    const shipmentDistance = transporterDistanceTotalKm(group.items);
    const hasAvailabilityIssue =
      !group.route_is_complete || (group.schedule_inactive_zones?.length ?? 0) > 0;
    const packageSummary = formatShipmentPackageSummary(group.items[0]);
    const segmentIds = group.items.map((i) => i.segment_id);
    const pill = groupPill(group);
    return (
      <Card
        key={group.key}
        className={cn(
          "cursor-pointer transition-colors hover:border-primary/40",
          !group.actionable && "border-danger/25 bg-danger/[0.03]",
        )}
        onClick={() => setSelectedKey(group.key)}
      >
        <CardContent className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
          <GroupThumb group={group} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold">{group.product_name ?? `Order #${group.order_id}`}</p>
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              Order #{group.order_id}
              {group.route_labels.length > 0 ? ` · ${group.route_labels.join(" · ")}` : ""}
              {" · "}
              {group.sender_name || "Seller"} → {group.receiver_name || "Buyer"}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {group.sender_address || "—"} → {group.destination_address || "—"}
                </span>
              </span>
              {packageSummary ? (
                <span className="inline-flex items-center gap-1">
                  <Package className="h-3.5 w-3.5 shrink-0 text-primary" />
                  {packageSummary}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <Truck className="h-3.5 w-3.5 shrink-0 text-primary" />
                {group.items.length} leg{group.items.length === 1 ? "" : "s"}
                {group.transporters.length > 0 ? ` · ${group.transporters.join(", ")}` : ""}
              </span>
              {shipmentDistance != null ? (
                <span className="inline-flex items-center gap-1">
                  <RouteIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                  {formatDistanceKm(shipmentDistance)}
                </span>
              ) : null}
            </div>
            {group.actionable && (group.pendingCount > 0 || hasAvailabilityIssue) ? (
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
                {group.pendingCount > 0 ? (
                  <span className="text-amber-700 dark:text-amber-300">
                    {group.pendingCount} leg{group.pendingCount === 1 ? "" : "s"} waiting for your answer
                  </span>
                ) : null}
                {hasAvailabilityIssue ? (
                  <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                    <Clock className="h-3 w-3" />
                    Route availability limited
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {segmentCostTotal ? (
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Your fee</p>
                <p className="text-lg font-bold">{segmentCostTotal}</p>
              </div>
            ) : null}
            <OrderDetailsButton orderId={group.order_id} segmentIds={segmentIds} />
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">Active requests</h3>
          <p className="text-xs text-muted-foreground">
            Legs waiting for your answer and legs you accepted, on the current route of each order. Press
            Details for the whole shipment, or open a card to answer and update your legs.
          </p>
        </div>
        {totalPending > 0 && (
          <p className="text-sm text-muted-foreground">
            {totalPending} leg{totalPending === 1 ? "" : "s"} waiting for your answer across{" "}
            {activeGroups.length} order{activeGroups.length === 1 ? "" : "s"}.
          </p>
        )}
        {activeGroups.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-center text-sm text-muted-foreground">
              No active confirmation requests right now.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">{activeGroups.map(renderGroupCard)}</div>
        )}
      </section>

      {historyGroups.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Rejected & previous routes</h3>
            <p className="text-xs text-muted-foreground">
              Routes you or another driver rejected, or that were replaced after reselection.
              These are history only — they are not mixed with active requests.
            </p>
          </div>
          <div className="space-y-3">{historyGroups.map(renderGroupCard)}</div>
        </section>
      )}

      <OrderDetailModal
        open={detailOpen && detailOrder != null}
        order={detailOrder}
        canEditPackage={false}
        viewerRole="driver"
        highlightSegmentIds={detailSegmentIds}
        counterpartyLabel={
          detailOrder
            ? `${detailOrder.sender_name || "Seller"} → ${detailOrder.receiver_name || "Buyer"}`
            : ""
        }
        onClose={() => {
          setDetailOpen(false);
          setDetailOrder(null);
        }}
        onMessage={onMessage}
      />
    </div>
  );
}

const LEG_STATUS_BADGE: Record<string, string> = {
  not_started: "bg-muted text-muted-foreground border border-border",
  picked_up: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20",
  in_transit: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20",
};

interface SegmentCardProps {
  item: TransporterConfirmationItem;
  readOnly?: boolean;
  actingId: number | null;
  legUpdatingId: number | null;
  onAccept: (segmentId: number) => void;
  onSegmentLegAction: (segmentId: number, legStatus: "picked_up" | "in_transit") => void;
  onOpenReject: (segmentId: number) => void;
  /** The buyer's code closed the order. */
  onDelivered: () => void;
}

function SegmentCard({
  item,
  readOnly = false,
  actingId,
  legUpdatingId,
  onAccept,
  onSegmentLegAction,
  onOpenReject,
  onDelivered,
}: SegmentCardProps) {
  const [showMap, setShowMap] = useState(false);
  const showPickedUp = !readOnly && canSegmentMarkPickedUp(item);
  const showInTransit = !readOnly && canSegmentMarkInTransit(item);
  const legUpdating = legUpdatingId === item.segment_id;
  const handoffLabel = pffHandoffRoleLabel(item.handoff_role);
  const blockedReason = segmentActionBlockedReason(item);
  const segmentUnavailable = item.zone_schedule_active === false;
  const zoneLabel =
    item.zone_id != null
      ? `Zone #${item.zone_id}`
      : item.zone_ids && item.zone_ids.length > 0
        ? `Zones ${item.zone_ids.join(", ")}`
        : null;

  const statusPill =
    item.status === "pending"
      ? { tone: "waiting" as const, label: "Waiting for you" }
      : item.status === "accepted"
        ? { tone: "success" as const, label: "Accepted" }
        : { tone: "danger" as const, label: "Rejected" };
  const legActions =
    item.status === "accepted" && item.route_selection_status === "confirmed" && (showPickedUp || showInTransit);

  return (
    <Card className={cn(segmentUnavailable && "border-sky-500/40", readOnly && "opacity-95")}>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
            {item.segment_index + 1}
          </span>
          <div className="min-w-0 flex-1">
            {item.leg_phase ? (
              <p className="text-xs font-medium uppercase tracking-wide text-violet-700 dark:text-violet-300">
                {pffLegPhaseLabel(item.leg_phase)}
              </p>
            ) : null}
            <p className="break-words font-semibold">
              {item.from_label} → {item.to_label}
            </p>
            <p className="text-xs text-muted-foreground">
              Your leg{zoneLabel ? ` · ${zoneLabel}` : ""}
            </p>
            {handoffLabel ? (
              <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">{handoffLabel}</p>
            ) : null}
          </div>
          <StatusPill tone={statusPill.tone} dot>
            {statusPill.label}
          </StatusPill>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <OrderFact icon={Truck} label="Driver" value={item.transporter_name} />
          {item.driver_name && item.driver_name !== item.transporter_name ? (
            <OrderFact icon={Shapes} label="Driver name on the zone" value={item.driver_name} />
          ) : null}
          {item.transport_method ? (
            <OrderFact icon={Navigation} label="Method" value={capitalize(item.transport_method)} />
          ) : null}
          <OrderFact icon={RouteIcon} label="Distance" value={formatDistanceKm(item.distance_km)} />
          <OrderFact icon={CalendarClock} label="Request sent" value={formatDate(item.sent_at)} />
          <OrderFact icon={Package} label={item.leg_phase === "payment" ? "Payment" : "Package"} value={segmentPackageText(item)} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
          <div>
            <p className="text-xs text-muted-foreground">Your fee for this leg</p>
            <p
              className={cn(
                "text-lg font-bold",
                item.final_cost == null && "text-amber-700 dark:text-amber-300"
              )}
            >
              {transporterSegmentCostLabel(item)}
            </p>
            {item.final_cost == null && item.status === "pending" ? (
              <p className="text-xs text-muted-foreground">
                Set or update it on{" "}
                <Link href="/quote-requests" className="font-medium text-primary hover:underline">
                  Set prices
                </Link>
                .
              </p>
            ) : null}
          </div>
          {!readOnly && item.status === "pending" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => onAccept(item.segment_id)}
                disabled={actingId === item.segment_id}
              >
                {actingId === item.segment_id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Accept
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-danger/40 text-danger hover:bg-danger/5"
                onClick={() => onOpenReject(item.segment_id)}
                disabled={actingId === item.segment_id}
              >
                <X className="h-4 w-4" />
                Reject
              </Button>
            </div>
          ) : legActions ? (
            <div className="flex flex-wrap gap-2">
              {showPickedUp && (
                <Button
                  type="button"
                  disabled={legUpdating}
                  onClick={() => onSegmentLegAction(item.segment_id, "picked_up")}
                >
                  {legUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
                  Picked up
                </Button>
              )}
              {showInTransit && (
                <Button
                  type="button"
                  disabled={legUpdating}
                  onClick={() => onSegmentLegAction(item.segment_id, "in_transit")}
                >
                  {legUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
                  In transit
                </Button>
              )}
            </div>
          ) : null}
        </div>

        <SegmentAvailabilityBadge item={item} />

        {item.status === "accepted" && item.route_selection_status === "confirmed" && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "w-fit rounded-full px-2 py-0.5 text-xs font-medium",
                LEG_STATUS_BADGE[item.leg_status] ?? LEG_STATUS_BADGE.not_started
              )}
            >
              Leg: {SEGMENT_LEG_LABELS[item.leg_status]}
            </span>
            {blockedReason ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">{blockedReason}</p>
            ) : null}
          </div>
        )}

        {!readOnly && item.card?.enter_code ? (
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
            <DeliveryCodeEntry orderId={item.order_id} onDelivered={onDelivered} />
          </div>
        ) : null}

        {item.status !== "pending" && item.rejection_reason ? (
          <p className="text-xs text-danger">Rejection reason: {item.rejection_reason}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setShowMap((open) => !open)}>
            <MapIcon className="h-3.5 w-3.5" />
            {showMap ? "Hide map" : "View map"}
            {showMap ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        </div>

        {showMap && <ConfirmationSegmentMap item={item} />}
      </CardContent>
    </Card>
  );
}

interface RouteConfirmationStatusPanelProps {
  confirmation: RouteConfirmationStatus;
  className?: string;
}

export function RouteConfirmationStatusPanel({
  confirmation,
  className,
}: RouteConfirmationStatusPanelProps) {
  return (
    <div className={cn("rounded-xl border border-border p-4 space-y-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <RouteStatusBadge status={confirmation.selection_status} />
        {confirmation.payment_status === "ready" && (
          <span className="rounded-full px-2 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            Payment ready
          </span>
        )}
      </div>
      <OrderProgressBar
        percent={confirmation.progress_percent}
        label="Segment confirmation progress"
      />
      <div className="space-y-2">
        {confirmation.segments.map((seg) => (
          <div
            key={seg.segment_id}
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs",
              seg.status === "accepted" && "bg-green-500/5 border border-green-500/20",
              seg.status === "pending" && "bg-amber-500/5 border border-amber-500/20",
              seg.status === "rejected" && "bg-red-500/5 border border-red-500/20"
            )}
          >
            <div>
              <p className="font-medium">
                {seg.from_label} → {seg.to_label}
              </p>
              <p className="text-muted-foreground">{seg.transporter_name}</p>
            </div>
            <div className="text-right">
              <p className="capitalize font-medium">{seg.status}</p>
              <p className="text-muted-foreground capitalize">
                Leg: {SEGMENT_LEG_LABELS[seg.leg_status ?? "not_started"]}
              </p>
              {seg.final_cost != null && (
                <p className="text-muted-foreground">
                  {formatCurrency(seg.final_cost, seg.currency)}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
