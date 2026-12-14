"use client";

import Link from "next/link";
import { useState } from "react";
import { Clock, CreditCard, Flag, Loader2 } from "lucide-react";
import { ReportProblemDialog } from "@/components/payments/ReportProblemDialog";
import { TestModeNote, shortDay } from "@/components/payments/paymentUi";
import { Button } from "@/components/ui/button";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { usePageRestored } from "@/hooks/usePageRestored";
import { cad } from "@/lib/mdtmsLabels";
import { getOrderPayment, payByCard } from "@/lib/paymentApi";
import { showToast } from "@/lib/toast";
import type { CardPayment, OrderPayment, OrderRefund } from "@/types/payment";

const REFUND_PILLS: Record<OrderRefund["status"], { tone: StatusTone; label: string }> = {
  on_its_way: { tone: "transit", label: "Being sent" },
  done: { tone: "success", label: "Sent back" },
  failed: { tone: "danger", label: "Did not arrive" },
};

/** What the seller or the System Admin reads; the buyer's own words come from the server. */
function othersNote(card: CardPayment, pickup: boolean, seller: boolean): string {
  switch (card.state) {
    case "waiting":
      return pickup
        ? "The buyer pays by card once you have accepted the order."
        : "The buyer pays by card once every driver has confirmed.";
    case "due":
      return "The buyer has been asked to pay by card.";
    case "paid":
      return seller
        ? "The buyer has paid. Your part becomes available some days after the buyer has the goods."
        : "The buyer has paid. The money is passed on some days after the buyer has the goods.";
    case "refunded":
      return "The payment went back to the buyer.";
    default:
      return "This order was closed before the buyer paid.";
  }
}

/** An order paid by card inside MDTMS: the bill, the payment, and money that goes back. */
export function CardPaymentPanel({
  payment,
  card,
  audience,
  pickup,
  checking,
  onChanged,
}: {
  payment: OrderPayment;
  card: CardPayment;
  audience: "buyer" | "seller" | "admin";
  pickup: boolean;
  /** The buyer is back from Stripe's page, and Stripe has not confirmed the payment yet. */
  checking: boolean;
  onChanged: (payment: OrderPayment) => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  usePageRestored(() => setLeaving(false));
  const buyer = audience === "buyer";
  const hasStorage = card.lines.some((l) => l.kind === "storage");

  /** Leaves for Stripe's page. The button stays busy until the browser has gone there. */
  async function pay() {
    setLeaving(true);
    try {
      const answer = await payByCard(payment.order_id);
      if ("url" in answer) {
        window.location.assign(answer.url);
        return;
      }
      onChanged(await getOrderPayment(payment.order_id));
      showToast("This order is already paid.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open the payment page", "error");
    }
    setLeaving(false);
  }

  return (
    <div className="space-y-4">
      <dl className="space-y-1.5 border-t border-border pt-3 text-sm">
        {card.lines.map((line, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0 text-muted-foreground">{line.label}</dt>
            <dd className="shrink-0 tabular-nums">{cad(line.amount)}</dd>
          </div>
        ))}
        {card.total != null ? (
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className="text-lg font-bold tabular-nums">{cad(card.total)}</dd>
          </div>
        ) : null}
      </dl>

      {!buyer ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {othersNote(card, pickup, audience === "seller")}{" "}
          {audience === "seller" && card.state === "paid" ? (
            <Link href="/payouts" className="font-medium text-primary hover:underline">
              See Payouts
            </Link>
          ) : null}
        </p>
      ) : null}

      {buyer && card.state === "waiting" && card.note ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          <Clock className="mt-px h-3.5 w-3.5 shrink-0" /> {card.note}
        </p>
      ) : null}

      {buyer && card.state === "due" && checking ? (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
          <Loader2 className="mt-px h-3.5 w-3.5 shrink-0 animate-spin" /> Waiting for Stripe to confirm your payment. You do
          not have to pay again.
        </p>
      ) : null}

      {buyer && card.state === "due" && !checking ? (
        <div className="space-y-2">
          <TestModeNote mode={card.mode}>
            On Stripe&apos;s page, use card 4242 4242 4242 4242 with any later date and any 3 digits.
          </TestModeNote>
          {card.note ? (
            <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">{card.note}</p>
          ) : (
            <Button size="lg" className="w-full" onClick={() => void pay()} disabled={leaving}>
              {leaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
              Pay {card.total != null ? cad(card.total) : "by card"}
            </Button>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            You pay on Stripe&apos;s secure page; MDTMS never sees your card number.
            {hasStorage ? " What you pay for storage and do not use goes back to your card." : ""}
          </p>
        </div>
      ) : null}

      {card.delivery_code ? (
        <p className="text-xs leading-relaxed text-muted-foreground">MDTMS pays the seller only after you have the goods.</p>
      ) : null}
      {!buyer || card.state !== "due" ? <TestModeNote mode={card.mode} /> : null}

      {card.refunds.length > 0 ? (
        <ul className="space-y-3 border-t border-border pt-3">
          {card.refunds.map((refund) => (
            <RefundRow key={refund.id} refund={refund} buyer={buyer} />
          ))}
        </ul>
      ) : null}

      {buyer && card.state === "paid" ? (
        card.report_blocked ? (
          <p className="text-xs text-muted-foreground">{card.report_blocked}</p>
        ) : (
          <>
            <Button variant="outline" size="sm" onClick={() => setReporting(true)}>
              <Flag className="h-4 w-4" /> Report a problem
            </Button>
            <ReportProblemDialog
              orderId={payment.order_id}
              open={reporting}
              onClose={() => setReporting(false)}
              onReported={(next) => {
                setReporting(false);
                showToast("Thank you. The System Admin looks into it.", "success");
                onChanged(next);
              }}
            />
          </>
        )
      ) : null}
    </div>
  );
}

function RefundRow({ refund, buyer }: { refund: OrderRefund; buyer: boolean }) {
  const pill = REFUND_PILLS[refund.status];
  const reason = refund.reason ? refund.reason.charAt(0).toUpperCase() + refund.reason.slice(1) : null;
  return (
    <li className="space-y-1 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium tabular-nums">
          {cad(refund.amount)} back to {buyer ? "your" : "the buyer's"} card
        </span>
        <StatusPill tone={pill.tone} dot>
          {pill.label}
        </StatusPill>
      </div>
      <p className="text-xs text-muted-foreground">
        {reason ? `${reason} · ` : ""}
        {shortDay(refund.created_at)}
      </p>
      {refund.note ? <p className="text-xs text-muted-foreground">{refund.note}</p> : null}
      {refund.status === "done" && buyer && !refund.note ? (
        <p className="text-xs text-muted-foreground">Your bank can take 5 to 10 working days to show it.</p>
      ) : null}
    </li>
  );
}
