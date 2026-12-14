"use client";

import Link from "next/link";
import { Landmark, Package, Truck, Warehouse, type LucideIcon } from "lucide-react";
import { bankText, longDay, shortDay } from "@/components/payments/paymentUi";
import { Card, CardContent } from "@/components/ui/card";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { useAuth } from "@/hooks/useAuth";
import { cad } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type { MoneyShare, PayoutView } from "@/types/payouts";

/** Each kind of work, and where the person who did it finds the order. */
const KINDS: Record<MoneyShare["kind"], { icon: LucideIcon; role: UserRole; href: (orderId: number) => string }> = {
  goods: { icon: Package, role: "sender", href: (id) => `/orders/${id}` },
  transport: { icon: Truck, role: "driver", href: (id) => `/confirmations/order/${id}/tracking` },
  storage: { icon: Warehouse, role: "pitstop", href: () => "/pitstop/packages" },
};

function sharePill(share: MoneyShare): { tone: StatusTone; label: string } {
  switch (share.status) {
    case "working":
      return { tone: "neutral", label: "Job not finished" };
    case "waiting":
      return { tone: "waiting", label: share.available_at ? `Available ${shortDay(share.available_at)}` : "Waiting" };
    case "on_hold":
      return { tone: "danger", label: "On hold" };
    case "available":
      return { tone: "success", label: "Available" };
    case "in_payout":
      return { tone: "transit", label: "On its way" };
    case "paid":
      return { tone: "done", label: "Paid" };
    default:
      return { tone: "neutral", label: "Closed" };
  }
}

export const PAYOUT_PILLS: Record<PayoutView["status"], { tone: StatusTone; label: string }> = {
  in_progress: { tone: "waiting", label: "Being sent" },
  on_its_way: { tone: "transit", label: "On its way" },
  paid: { tone: "done", label: "Paid" },
  failed: { tone: "danger", label: "Came back" },
  canceled: { tone: "neutral", label: "Stopped" },
};

export const PAYOUT_KINDS: Record<PayoutView["kind"], string> = {
  weekly: "Weekly payout",
  withdraw: "Withdrawal",
  stripe: "Sent from Stripe",
};

function ListCard({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-0">
        <p className="border-b border-border px-5 py-4 font-semibold">{title}</p>
        {count === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p> : <ul className="divide-y divide-border">{children}</ul>}
      </CardContent>
    </Card>
  );
}

/** What the person earned on each job and where that money is. */
export function ShareList({ shares }: { shares: MoneyShare[] }) {
  return (
    <ListCard title="Your jobs" count={shares.length} empty="Your part of each order a buyer pays by card shows up here.">
      {shares.map((share) => (
        <ShareRow key={share.id} share={share} />
      ))}
    </ListCard>
  );
}

function ShareRow({ share }: { share: MoneyShare }) {
  const { user } = useAuth();
  const kind = KINDS[share.kind];
  const pill = sharePill(share);
  const Icon = kind.icon;
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="break-words text-sm font-medium">{share.label}</p>
        <p className="text-xs text-muted-foreground">
          {user?.role === kind.role ? (
            <Link href={kind.href(share.order_id)} className="font-medium text-foreground hover:text-primary hover:underline">
              Order #{share.order_id}
            </Link>
          ) : (
            `Order #${share.order_id}`
          )}{" "}
          · {share.task_id} · {shortDay(share.created_at)}
        </p>
        {share.note ? <p className="mt-1 text-xs text-muted-foreground">{share.note}</p> : null}
      </div>
      <div className="ml-auto flex items-center gap-4">
        <StatusPill tone={pill.tone} dot>
          {pill.label}
        </StatusPill>
        <p className={cn("min-w-[5.5rem] text-right text-sm font-semibold tabular-nums", share.status === "closed" && "text-muted-foreground")}>
          {share.up_to ? <span className="block text-[11px] font-normal text-muted-foreground">up to</span> : null}
          {cad(share.net)}
          {share.deductions > 0 ? (
            <span className="block text-[11px] font-normal text-muted-foreground">
              {cad(share.gross)} − {cad(share.deductions)}
            </span>
          ) : null}
        </p>
      </div>
    </li>
  );
}

/** Every payout to the person's bank. */
export function PayoutList({ payouts }: { payouts: PayoutView[] }) {
  return (
    <ListCard title="Payouts to your bank" count={payouts.length} empty="Nothing has gone to your bank yet.">
      {payouts.map((payout) => {
        const pill = PAYOUT_PILLS[payout.status];
        return (
          <li key={payout.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Landmark className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-sm font-medium">
                {PAYOUT_KINDS[payout.kind]}, {longDay(payout.created_at)}
              </p>
              <p className="text-xs text-muted-foreground">
                {payout.bank ? bankText(payout.bank) : "Your bank"}
                {payout.arrives_on ? ` · expected ${longDay(payout.arrives_on)}` : ""}
              </p>
              {payout.note ? <p className="mt-1 text-xs text-muted-foreground">{payout.note}</p> : null}
              {payout.reference ? <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{payout.reference}</p> : null}
            </div>
            <div className="ml-auto flex items-center gap-4">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
              <p className="min-w-[5.5rem] text-right text-sm font-semibold tabular-nums">{cad(payout.amount)}</p>
            </div>
          </li>
        );
      })}
    </ListCard>
  );
}
