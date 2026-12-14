"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, History, type LucideIcon } from "lucide-react";
import { shortDate } from "@/components/orders/BuyerOrderCard";
import { ProductThumb } from "@/components/products/productUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { StatusPill, trackingStatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { TIME_SLOT_LABELS, money } from "@/lib/mdtmsLabels";
import { cn, formatDate } from "@/lib/utils";
import type { AdminOrderRow, AuditEntry } from "@/types/admin";
import type { ProductCategory, TimeSlot } from "@/types/mdtms";

/** Status of an order row; a deleted order says so first. */
export function orderRowPill(row: { tracking_status: string; deleted_at: string | null }): { tone: StatusTone; label: string } {
  if (row.deleted_at) return { tone: "danger", label: "Deleted" };
  return trackingStatusPill(row.tracking_status);
}

const PAYMENT_TEXT: Record<string, string> = { unpaid: "Unpaid", paid: "Paid", refunded: "Refunded" };

export function paymentText(status: string): string {
  return PAYMENT_TEXT[status] ?? status;
}

export function slotName(slot: string | null): string {
  return slot ? TIME_SLOT_LABELS[slot as TimeSlot] ?? slot : "Anytime";
}

/** The head of a card with settings: what they are about, in one line. */
export function SectionTitle({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <CardTitle>{title}</CardTitle>
        <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

/** A figure with its label, for the top of an admin page or tab. */
export function StatTile({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <Card className={cn(emphasis && "border-primary/40")}>
      <CardContent className="space-y-1 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

/** Orders as a table; each row opens the order. */
export function AdminOrderTable({
  rows,
  empty = "No orders.",
  showSeller = true,
  showBuyer = true,
}: {
  rows: AdminOrderRow[] | null;
  empty?: string;
  showSeller?: boolean;
  showBuyer?: boolean;
}) {
  const columns = 5 + (showSeller ? 1 : 0) + (showBuyer ? 1 : 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-4 py-3 font-medium">Order</th>
            {showSeller ? <th className="px-4 py-3 font-medium">Seller</th> : null}
            {showBuyer ? <th className="px-4 py-3 font-medium">Buyer</th> : null}
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Payment</th>
            <th className="px-4 py-3 text-right font-medium">Goods</th>
            <th className="px-4 py-3 font-medium">Delivery day</th>
          </tr>
        </thead>
        <tbody>
          {rows === null ? (
            <tr>
              <td colSpan={columns} className="px-4 py-10 text-center text-muted-foreground">
                Loading…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns} className="px-4 py-10 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const pill = orderRowPill(row);
              return (
                <tr key={row.id} className={cn("border-b border-border/70 last:border-0 hover:bg-muted/40", row.deleted_at && "opacity-75")}>
                  <td className="px-4 py-3">
                    <Link href={`/orders/${row.id}`} className="group flex min-w-0 items-center gap-3">
                      <ProductThumb
                        url={row.image_url}
                        category={row.category as ProductCategory | null}
                        className="h-10 w-10"
                      />
                      <span className="min-w-0">
                        <span className="font-medium group-hover:text-primary group-hover:underline">
                          #{row.id} {row.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {row.quantity_text ? `${row.quantity_text} · ` : ""}
                          {row.shipping_method === "pickup" ? "Buyer picks up" : "MDTMS delivery"} · {formatDate(row.created_at)}
                        </span>
                      </span>
                    </Link>
                  </td>
                  {showSeller ? (
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={`/admin/users/${row.seller_id}`} className="hover:text-primary hover:underline">
                        {row.seller_name}
                      </Link>
                    </td>
                  ) : null}
                  {showBuyer ? (
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={`/admin/users/${row.buyer_id}`} className="hover:text-primary hover:underline">
                        {row.buyer_name}
                      </Link>
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <StatusPill tone={pill.tone} dot>
                      {pill.label}
                    </StatusPill>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{paymentText(row.payment_status)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{money(row.goods_total)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {row.delivery_date ? `${shortDate(row.delivery_date)} · ${slotName(row.delivery_slot)}` : "—"}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/** What the System Admin changed, newest first. */
export function AuditList({ entries, empty = "No admin changes yet." }: { entries: AuditEntry[] | null; empty?: string }) {
  if (entries === null) return <div className="h-24 animate-pulse rounded-xl bg-muted" />;
  if (entries.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <History className="h-4 w-4 shrink-0" />
        {empty}
      </div>
    );
  }
  return (
    <ol className="space-y-3">
      {entries.map((entry) => {
        const reason = typeof entry.details.reason === "string" && entry.details.reason ? entry.details.reason : null;
        return (
          <li key={entry.id} className="flex gap-3">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm">{entry.summary}</p>
              {reason && !entry.summary.includes(reason) ? (
                <p className="text-xs text-muted-foreground">Reason: {reason}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {entry.admin_name ?? "System Admin"} · {formatDate(entry.created_at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "26–50 of 80" with previous and next. */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (total <= pageSize) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-end gap-2 px-4 py-3 text-sm text-muted-foreground">
      <span>
        {first}–{last} of {total}
      </span>
      <Button size="sm" variant="ghost" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onPage(page + 1)} disabled={last >= total} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
