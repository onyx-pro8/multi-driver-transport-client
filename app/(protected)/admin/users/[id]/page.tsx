"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Ban, Building2, CalendarDays, Mail, MapPin, Phone, RotateCcw, ShieldCheck, Snowflake } from "lucide-react";
import { AdminOrderTable, AuditList, StatTile } from "@/components/admin/adminUi";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { OrderFact } from "@/components/orders/OrderJourneySteps";
import { StorageStatusPill, TemperatureBadge } from "@/components/pitstop/pitstopUi";
import { ProductStatusPill, ProductThumb } from "@/components/products/productUi";
import { RatingsCard, ratingTileHint, ratingTileValue } from "@/components/ratings/ratingUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { StatusPill, trackingStatusPill } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { getAdminUser, reactivateUser, suspendUser } from "@/lib/adminApi";
import { dimensions, money, priceLabel, quantityLabel, slotsSummary } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { cn, formatDate, userInitials } from "@/lib/utils";
import type { AdminDriverTab, AdminPitstopTab, AdminSellerTab, AdminUserDetail } from "@/types/admin";
import type { ProductCategory, ProductStatus, ProductUnit } from "@/types/mdtms";

type Tab = "driver" | "sender" | "receiver" | "pitstop" | "log";

const TAB_LABELS: Record<Tab, string> = {
  driver: "Driver",
  sender: "Seller",
  receiver: "Buyer",
  pitstop: "Pit-Stop",
  log: "Change log",
};

export default function AdminUserPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setDetail(await getAdminUser(id));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the account");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell
        title={detail?.user.full_name ?? "Account"}
        subtitle={detail ? `Account #${detail.user.id}` : "Loading…"}
      >
        <div className="px-4 pb-4 sm:px-6">
          <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Users
          </Link>
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {detail ? <UserDetail detail={detail} onChange={setDetail} /> : null}
        {!detail && !error ? <div className="mx-6 h-96 animate-pulse rounded-2xl bg-muted" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}

function UserDetail({ detail, onChange }: { detail: AdminUserDetail; onChange: (d: AdminUserDetail) => void }) {
  const { user } = detail;
  const tabs: Tab[] = [
    ...(detail.driver ? (["driver"] as Tab[]) : []),
    ...(detail.seller ? (["sender"] as Tab[]) : []),
    ...(detail.buyer ? (["receiver"] as Tab[]) : []),
    ...(detail.pitstop ? (["pitstop"] as Tab[]) : []),
    "log",
  ];
  const [tab, setTab] = useState<Tab>(() => {
    const asked = typeof window === "undefined" ? null : (new URLSearchParams(window.location.search).get("tab") as Tab | null);
    return asked && tabs.includes(asked) ? asked : tabs[0];
  });

  function choose(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", `/admin/users/${user.id}?tab=${next}`);
  }

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <AccountCard detail={detail} onChange={onChange} />

      <div className="flex flex-wrap gap-1 border-b border-border" role="tablist" aria-label="Account sections">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => choose(t)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === "driver" && detail.driver ? <DriverSection data={detail.driver} /> : null}
      {tab === "sender" && detail.seller ? <SellerSection data={detail.seller} userId={user.id} /> : null}
      {tab === "receiver" && detail.buyer ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Orders" value={detail.buyer.stats.orders} emphasis />
            <StatTile label="Running" value={detail.buyer.stats.open} />
            <StatTile label="Delivered" value={detail.buyer.stats.delivered} hint={`${detail.buyer.stats.cancelled} cancelled`} />
            <StatTile label="Paid for goods" value={money(detail.buyer.stats.spent)} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Orders</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <AdminOrderTable rows={detail.buyer.orders} showBuyer={false} empty="No orders yet." />
            </CardContent>
          </Card>
        </div>
      ) : null}
      {tab === "pitstop" && detail.pitstop ? <PitstopSection data={detail.pitstop} userId={user.id} /> : null}
      {tab === "log" ? (
        <Card>
          <CardContent className="p-5">
            <AuditList entries={detail.log} empty="The System Admin has not changed this account." />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function AccountCard({ detail, onChange }: { detail: AdminUserDetail; onChange: (d: AdminUserDetail) => void }) {
  const { user, open_work: work } = detail;
  const { user: me } = useAuth();
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const running = [
    work.orders ? `${work.orders} order${work.orders === 1 ? "" : "s"}` : "",
    work.segments ? `${work.segments} driving job${work.segments === 1 ? "" : "s"}` : "",
    work.packages ? `${work.packages} Pit-Stop package${work.packages === 1 ? "" : "s"}` : "",
  ].filter(Boolean);

  async function act(kind: "suspend" | "reactivate") {
    setBusy(true);
    try {
      const next = kind === "suspend" ? await suspendUser(user.id, reason.trim()) : await reactivateUser(user.id);
      onChange(next);
      setSuspending(false);
      setReason("");
      showToast(kind === "suspend" ? "Account suspended" : "Account active again", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not change the account", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
            {userInitials(user.full_name)}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{user.full_name}</h2>
              {user.is_active ? (
                <StatusPill tone="success" dot>
                  Active
                </StatusPill>
              ) : (
                <StatusPill tone="danger" dot>
                  Suspended
                </StatusPill>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {user.roles.length ? user.roles.map((r) => <RoleBadge key={r} role={r} size="md" />) : <span className="text-sm text-muted-foreground">No participant type chosen yet</span>}
            </div>
            <div className="grid gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
              <span className="inline-flex items-center gap-2">
                <Mail className="h-4 w-4" /> {user.email}
              </span>
              <span className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4" /> {user.phone || "No phone"}
              </span>
              {user.company_name ? (
                <span className="inline-flex items-center gap-2">
                  <Building2 className="h-4 w-4" /> {user.company_name}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> {user.szp_linked ? "Signs in with Safe Zone Patrol" : "Signs in with email"}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            {user.is_active && me?.id !== user.id && !suspending ? (
              <Button variant="outline" onClick={() => setSuspending(true)}>
                <Ban className="h-4 w-4" /> Suspend account
              </Button>
            ) : null}
            {!user.is_active ? (
              <Button onClick={() => act("reactivate")} disabled={busy}>
                <RotateCcw className="h-4 w-4" /> {busy ? "Saving…" : "Make active again"}
              </Button>
            ) : null}
          </div>
        </div>

        {!user.is_active ? (
          <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-4 text-sm">
            <p className="font-medium text-red-700 dark:text-red-300">
              Suspended{user.suspended_at ? ` on ${formatDate(user.suspended_at)}` : ""}
            </p>
            {user.suspend_reason ? <p className="text-muted-foreground">Reason: {user.suspend_reason}</p> : null}
            <p className="text-muted-foreground">The account cannot sign in or act until it is made active again.</p>
          </div>
        ) : null}

        {suspending ? (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="font-medium">Suspend {user.full_name}?</p>
            <p className="text-sm text-muted-foreground">
              The account is signed out at once and cannot sign in again until you make it active.
              {running.length ? ` Still running: ${running.join(", ")}. They stay as they are, so check them first.` : " Nothing is running for this account."}
            </p>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is the account suspended? Kept in the change log."
              rows={2}
              aria-label="Reason"
            />
            <div className="flex gap-2">
              <Button variant="destructive" onClick={() => act("suspend")} disabled={busy || reason.trim().length < 3}>
                {busy ? "Suspending…" : "Suspend account"}
              </Button>
              <Button variant="ghost" onClick={() => setSuspending(false)} disabled={busy}>
                Keep active
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

const MODE_LABELS: Record<string, string> = { land: "Land", air: "Air", sea: "Sea" };
const LEG_LABELS: Record<string, string> = {
  not_started: "Not started",
  picked_up: "Picked up",
  in_transit: "On the road",
};

/** Where the driver's own leg stands; a finished order means every leg is done. */
function legText(leg: string, orderStatus: string): string {
  if (orderStatus === "DELIVERED") return "Done";
  if (orderStatus === "CANCELLED" || orderStatus === "REJECTED") return "Stopped";
  return LEG_LABELS[leg] ?? leg;
}

function DriverSection({ data }: { data: AdminDriverTab }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Delivered jobs" value={data.stats.delivered} emphasis />
        <StatTile label="Upcoming jobs" value={data.stats.upcoming} />
        <StatTile label="Orders declined" value={data.stats.declined} />
        <StatTile label="Earned" value={money(data.stats.earned)} hint="Delivered jobs, after booking fees" />
        <StatTile label="Rating" value={ratingTileValue(data.ratings.summary)} hint={ratingTileHint(data.ratings.summary)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Zones</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.zones.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">No zones yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 font-medium">Zone</th>
                    <th className="px-4 py-3 font-medium">Mode</th>
                    <th className="px-4 py-3 font-medium">Time slots</th>
                    <th className="px-4 py-3 font-medium">Pit-Stop</th>
                    <th className="px-4 py-3 text-right font-medium">Minimum fee</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.zones.map((z) => (
                    <tr key={z.id} className="border-b border-border/70 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium">{z.zone_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {z.driver_name} · {z.cells} cell{z.cells === 1 ? "" : "s"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5">
                          {MODE_LABELS[z.transport_mode ?? ""] ?? "—"}
                          {z.cooler_available ? (
                            <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-300" title="Has a cooler">
                              <Snowflake className="h-3.5 w-3.5" /> Cooler
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{slotsSummary(z.time_slots)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{z.pitstop_name ?? "Chosen by the system"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{money(z.minimum_fee)}</td>
                      <td className="px-4 py-3">
                        {z.available ? <StatusPill tone="success">Available</StatusPill> : <StatusPill tone="neutral">Off</StatusPill>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {data.company ? (
        <Card>
          <CardHeader>
            <CardTitle>Company</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <OrderFact icon={Building2} label={data.company.is_owner ? "Runs the company" : "Drives for"} value={data.company.name} />
            {data.company.members.length ? (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {data.company.members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <Link href={`/admin/users/${m.id}`} className="hover:text-primary hover:underline">
                      {m.full_name}
                    </Link>
                    <StatusPill tone={m.status === "active" ? "success" : "waiting"}>{m.status === "active" ? "Driver" : "Invited"}</StatusPill>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Job history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.jobs.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">No confirmed jobs yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Segment</th>
                    <th className="px-4 py-3 font-medium">Seller → Buyer</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Pay</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.jobs.map((j) => {
                    const pill = trackingStatusPill(j.order_status);
                    return (
                      <tr key={j.segment_id} className="border-b border-border/70 last:border-0">
                        <td className="px-4 py-3">
                          <Link href={`/orders/${j.order_id}`} className="font-medium hover:text-primary hover:underline">
                            #{j.order_id} {j.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {j.segment_index + 1} of {j.segment_count} · {legText(j.leg_status, j.order_status)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {j.seller_name} → {j.buyer_name}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill tone={pill.tone} dot>
                            {pill.label}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{money(j.amount)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{new Date(j.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <RatingsCard
        block={data.ratings}
        emptySummary="No ratings yet. Buyers and sellers rate each driver after delivery."
        orderHref={(id) => `/orders/${id}`}
      />
    </div>
  );
}

function SellerSection({ data, userId }: { data: AdminSellerTab; userId: number }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Orders" value={data.stats.orders} emphasis />
        <StatTile label="Running" value={data.stats.open} />
        <StatTile label="Delivered" value={data.stats.delivered} hint={`${data.stats.cancelled} cancelled or turned down`} />
        <StatTile label="Paid to the seller" value={money(data.stats.paid_total)} hint="Goods payments recorded as paid" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <OrderFact icon={Building2} label="Company" value={data.settings.company_name || "—"} />
            <OrderFact icon={Phone} label="Phone" value={data.settings.phone || "—"} />
            <OrderFact icon={MapPin} label="Pickup address" value={data.settings.pickup_address || "—"} />
            <OrderFact
              icon={ShieldCheck}
              label="Safe Zone Patrol"
              value={data.settings.szp_linked ? "Linked: listing messages go out under this name" : "Not linked: listings cannot be sent to buyers"}
            />
            <OrderFact
              icon={CalendarDays}
              label="Selling since"
              value={data.settings.selling_since ? new Date(data.settings.selling_since).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "No listings yet"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>Listings</CardTitle>
            <Link href={`/admin/listings?seller=${userId}`} className="text-sm font-medium text-primary hover:underline">
              Manage listings
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.listings.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">No listings yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 font-medium">Price</th>
                      <th className="px-4 py-3 font-medium">Stock</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.listings.map((p) => (
                      <tr key={p.id} className={cn("border-b border-border/70 last:border-0", p.removed && "opacity-70")}>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-3">
                            <ProductThumb url={p.image_url} category={p.category as ProductCategory} className="h-9 w-9" />
                            <span className="font-medium">{p.name || "Untitled item"}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3">{priceLabel(p.price, p.unit as ProductUnit)}</td>
                        <td className="px-4 py-3">{quantityLabel(p.stock_qty, p.unit as ProductUnit)}</td>
                        <td className="px-4 py-3">
                          {p.removed ? <span className="text-xs text-danger">Removed</span> : <ProductStatusPill status={p.status as ProductStatus} />}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{p.orders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Order history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <AdminOrderTable rows={data.orders} showSeller={false} empty="No orders yet." />
        </CardContent>
      </Card>
    </div>
  );
}

function PitstopSection({ data, userId }: { data: AdminPitstopTab; userId: number }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Packages held now" value={data.stats.stored_now} emphasis />
        <StatTile label="Released" value={data.stats.released} />
        <StatTile label="Storage fees" value={money(data.stats.fees)} hint="From released packages" />
        <StatTile label="Open problems" value={data.stats.problems} />
        <StatTile label="Rating" value={ratingTileValue(data.ratings.summary)} hint={ratingTileHint(data.ratings.summary)} />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Storage boxes and rates</CardTitle>
          <Link href={`/admin/pitstops?owner=${userId}`} className="text-sm font-medium text-primary hover:underline">
            Review and set rates
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {data.storages.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">No storage boxes yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 font-medium">Box</th>
                    <th className="px-4 py-3 font-medium">Size</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Provider rate</th>
                    <th className="px-4 py-3 text-right font-medium">System rate</th>
                    <th className="px-4 py-3 text-right font-medium">Charged</th>
                  </tr>
                </thead>
                <tbody>
                  {data.storages.map((s) => (
                    <tr key={s.id} className="border-b border-border/70 last:border-0">
                      <td className="px-4 py-3">
                        <p className="flex items-center gap-2 font-medium">
                          {s.name || "Untitled box"} <TemperatureBadge temperature={s.temperature} />
                        </p>
                        <p className="text-xs text-muted-foreground">{s.address || "No address"}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {dimensions(s.length_in, s.width_in, s.depth_in)}
                        <span className="block text-xs">
                          {s.max_weight_lbs ? `${s.max_weight_lbs} lb max · ` : ""}
                          {s.quantity} space{s.quantity === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StorageStatusPill status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{money(s.user_rate_per_hour, "/h")}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{money(s.system_rate_per_hour, "/h")}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-medium tabular-nums">{money(s.effective_rate_per_hour, "/h")}</span>
                        <span className="block text-xs text-muted-foreground">{s.rate_source === "system" ? "System rate" : "Provider rate"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <RatingsCard
        block={data.ratings}
        emptySummary="No ratings yet. Buyers and sellers rate the Pit-Stop after delivery."
        orderHref={(id) => `/orders/${id}`}
      />
    </div>
  );
}
