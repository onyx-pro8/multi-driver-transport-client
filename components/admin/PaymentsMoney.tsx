"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, ChevronRight, CreditCard, RefreshCw } from "lucide-react";
import parcelScan from "@/assets/photos/parcel-scan.webp";
import { PhotoEmptyState } from "@/components/brand/PhotoEmptyState";
import { PAYOUT_KINDS, PAYOUT_PILLS } from "@/components/payouts/MoneyLists";
import { TestModeNote, bankText, longDay, shortDay } from "@/components/payments/paymentUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { cad } from "@/lib/mdtmsLabels";
import { getPaymentsOverview } from "@/lib/paymentAdminApi";
import { cn } from "@/lib/utils";
import type { AttentionItem, CardOrderRow, PaymentsOverview } from "@/types/paymentAdmin";
import type { PayoutView } from "@/types/payouts";

/** All card money: what needs somebody, whose it is, and the latest payments and payouts. */
export function PaymentsMoney() {
  const [data, setData] = useState<PaymentsOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getPaymentsOverview());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the payments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return error ? <p className="text-sm text-danger">{error}</p> : <div className="h-96 animate-pulse rounded-2xl bg-muted" />;
  }
  if (!data.mode && data.payments.length === 0) {
    return (
      <PhotoEmptyState
        photo={parcelScan}
        icon={CreditCard}
        title="Card payments are not set up yet"
        text="Once Stripe is connected, this page shows what buyers paid, whose money it is, and everything that needs you."
        action={{ label: "Open the setup", href: "/admin/payments?tab=setup" }}
      />
    );
  }
  return (
    <div className="space-y-6">
      <TestModeNote mode={data.mode} />
      <AttentionCard items={data.attention} loading={loading} onReload={() => void load()} />
      <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <StripeBalance data={data} />
        <PlatformResult platform={data.platform} />
        <WithPeople money={data.with_people} />
      </div>
      <LatestPayments payments={data.payments} />
      <LatestPayouts payouts={data.payouts} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// What needs the admin
// ---------------------------------------------------------------------------

function AttentionCard({ items, loading, onReload }: { items: AttentionItem[]; loading: boolean; onReload: () => void }) {
  const reload = (
    <Button size="sm" variant="ghost" onClick={onReload} disabled={loading}>
      <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
    </Button>
  );
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 text-sm">Nothing needs you right now.</p>
          {reload}
        </CardContent>
      </Card>
    );
  }
  return (
    <Card className="border-amber-500/40">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          <CardTitle>{items.length === 1 ? "1 thing needs you" : `${items.length} things need you`}</CardTitle>
        </div>
        {reload}
      </CardHeader>
      <CardContent className="p-0 pt-3">
        <ul className="divide-y divide-border border-t border-border">
          {items.map((item) => (
            <li key={`${item.title}-${item.since}`}>
              <Link href={item.link} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/40">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium group-hover:text-primary">{item.title}</span>
                  <span className="block break-words text-sm text-muted-foreground">{item.text}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{shortDay(item.since)}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Where the money is
// ---------------------------------------------------------------------------

interface Line {
  label: string;
  hint?: string;
  amount: number;
}

/** A short sum: what there is, what goes off, and what is left. */
function SumCard({ title, hint, lines, total, children }: { title: string; hint: string; lines: Line[]; total?: Line & { bad?: boolean }; children?: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="space-y-2 text-sm">
          {lines.map((line) => (
            <div key={line.label} className="flex items-start justify-between gap-4">
              <dt className="min-w-0">
                {line.label}
                {line.hint ? <span className="block text-xs text-muted-foreground">{line.hint}</span> : null}
              </dt>
              <dd className="shrink-0 tabular-nums">{cad(line.amount)}</dd>
            </div>
          ))}
          {total ? (
            <div className="flex items-start justify-between gap-4 border-t border-border pt-2 font-semibold">
              <dt className="min-w-0">{total.label}</dt>
              <dd className={cn("shrink-0 text-base tabular-nums", total.bad && "text-danger")}>{cad(total.amount)}</dd>
            </div>
          ) : null}
        </dl>
        {children}
      </CardContent>
    </Card>
  );
}

function StripeBalance({ data }: { data: PaymentsOverview }) {
  const { stripe, owed, free, missing, platform } = data;
  const others: Line[] = [
    { label: "Belongs to sellers, drivers and Pit-Stops", amount: -owed.people },
    { label: "Storage that may be given back", amount: -owed.storage },
    { label: "Refunds on their way to buyers", amount: -owed.refunds },
  ].filter((line) => line.amount !== 0);
  if (!stripe || free === null) {
    return (
      <SumCard
        title="MDTMS's account at Stripe"
        hint={data.mode ? "Stripe does not answer now. Try again in a minute." : "Stripe is not connected."}
        lines={[{ label: "Belongs to others", amount: owed.total }]}
      />
    );
  }
  return (
    <SumCard
      title="MDTMS's account at Stripe"
      hint="Where the payments of buyers arrive"
      lines={[
        {
          label: "Stripe holds",
          hint: stripe.pending > 0 ? `${cad(stripe.pending)} of it is still on its way from the cards` : undefined,
          amount: stripe.available + stripe.pending,
        },
        ...(platform.disputes_open > 0
          ? [{ label: "Held by banks in disputes", hint: "Comes back when the dispute is won", amount: platform.disputes_open }]
          : []),
        ...others,
      ]}
      total={missing > 0 ? { label: "Missing", amount: missing, bad: true } : { label: "Free for MDTMS now", amount: free }}
    >
      <p className={cn("text-xs", missing > 0 ? "text-danger" : "text-muted-foreground")}>
        {missing > 0
          ? "Stripe holds less than belongs to others. Add this much to the Stripe account, and pay nothing out to MDTMS's own bank."
          : free > 0
            ? "You can send this much to MDTMS's own bank on Stripe's website. Leave the rest: it belongs to others."
            : "Pay nothing out to MDTMS's own bank now. What has arrived at Stripe belongs to others."}
      </p>
    </SumCard>
  );
}

function PlatformResult({ platform }: { platform: PaymentsOverview["platform"] }) {
  const lines: Line[] = [
    { label: "Fees from card orders", amount: platform.income },
    { label: "Stripe's card fees", amount: -platform.stripe_fees },
    { label: "Refunds MDTMS paid itself", amount: -platform.refunds_paid },
    { label: "Lost to disputes", amount: -platform.disputes_lost },
  ].filter((line, i) => i < 2 || line.amount !== 0);
  return (
    <SumCard
      title="What MDTMS earned"
      hint="From all card orders together"
      lines={lines}
      total={{ label: "Left for MDTMS", amount: platform.result, bad: platform.result < 0 }}
    >
      <p className="text-xs text-muted-foreground">
        Stripe&apos;s fees for paying people out are not in here. They are on Stripe&apos;s website.
      </p>
    </SumCard>
  );
}

function WithPeople({ money }: { money: PaymentsOverview["with_people"] }) {
  const lines: Line[] = [
    { label: "They can withdraw it", amount: money.available },
    { label: "On its way to their banks", amount: money.in_payout },
    { label: "Being taken back", amount: money.returning },
  ].filter((line, i) => i < 2 || line.amount !== 0);
  return <SumCard title="Passed on to people" hint="In the Stripe accounts of sellers, drivers and Pit-Stops" lines={lines} />;
}

// ---------------------------------------------------------------------------
// The latest payments and payouts
// ---------------------------------------------------------------------------

interface ListTableProps {
  title: string;
  columns: { label: string; right?: boolean }[];
  empty: string | null;
  /** The same rows for a phone, where a table this wide would hide the status. */
  phone: ReactNode;
  children: ReactNode;
}

function ListTable({ title, columns, empty, phone, children }: ListTableProps) {
  return (
    <Card>
      <CardContent className="p-0">
        <p className="border-b border-border px-5 py-4 font-semibold">{title}</p>
        {empty ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p>
        ) : (
          <>
            <ul className="divide-y divide-border/70 text-sm sm:hidden">{phone}</ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    {columns.map((column) => (
                      <th key={column.label} className={cn("whitespace-nowrap px-4 py-3 font-medium first:pl-5 last:pr-5", column.right && "text-right")}>
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">{children}</tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function PhoneRow({ title, text, amount, day, children }: { title: ReactNode; text: string; amount: number; day: string; children: ReactNode }) {
  return (
    <li className="space-y-2 px-5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {title}
          <span className="block text-xs text-muted-foreground">{text}</span>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{cad(amount)}</p>
          <p className="text-xs text-muted-foreground">{shortDay(day)}</p>
        </div>
      </div>
      {children}
    </li>
  );
}

function paymentPill(row: CardOrderRow): { tone: StatusTone; label: string } {
  if (row.on_hold) return { tone: "danger", label: "On hold" };
  if (row.refunded >= row.paid) return { tone: "neutral", label: "Refunded" };
  if (row.waiting > 0) return { tone: "waiting", label: "Not passed on yet" };
  if (row.released > 0) return { tone: "done", label: "Passed on" };
  return { tone: "transit", label: "Goes back to the buyer" };
}

function LatestPayments({ payments }: { payments: CardOrderRow[] }) {
  const columns = [
    { label: "Order" },
    { label: "Paid on" },
    { label: "Paid", right: true },
    { label: "Given back", right: true },
    { label: "Passed on", right: true },
    { label: "Waiting", right: true },
    { label: "Status" },
  ];
  const amount = (value: number) => (value > 0 ? cad(value) : <span className="text-muted-foreground">–</span>);
  const people = (row: CardOrderRow) => `${row.buyer} bought from ${row.seller}`;
  const orderLink = (row: CardOrderRow) => (
    <Link href={`/orders/${row.order_id}`} className="font-medium hover:text-primary hover:underline">
      #{row.order_id}
    </Link>
  );
  const phone = payments.map((row) => {
    const pill = paymentPill(row);
    return (
      <PhoneRow key={row.order_id} title={orderLink(row)} text={people(row)} amount={row.paid} day={row.paid_at}>
        <StatusPill tone={pill.tone} dot>
          {pill.label}
        </StatusPill>
      </PhoneRow>
    );
  });
  return (
    <ListTable title="Latest card payments" columns={columns} empty={payments.length === 0 ? "No order has been paid by card yet." : null} phone={phone}>
      {payments.map((row) => {
        const pill = paymentPill(row);
        return (
          <tr key={row.order_id} className="hover:bg-muted/40">
            <td className="min-w-[12rem] px-4 py-3 pl-5">
              {orderLink(row)}
              <span className="block text-xs text-muted-foreground">{people(row)}</span>
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{shortDay(row.paid_at)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{cad(row.paid)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{amount(row.refunded)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{amount(row.released)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{amount(row.waiting)}</td>
            <td className="px-4 py-3 pr-5">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
            </td>
          </tr>
        );
      })}
    </ListTable>
  );
}

/** The payout's own note speaks to the person; this is the same for the System Admin. */
function payoutNote(payout: PayoutView): string | null {
  if (payout.status === "failed") return "Their bank did not take it. They have the money again, and were told what to do.";
  if (payout.status === "canceled") return "It was stopped before it left. They have the money again.";
  return payout.note ? "Stripe has not answered yet. MDTMS keeps checking." : null;
}

function LatestPayouts({ payouts }: { payouts: PaymentsOverview["payouts"] }) {
  const columns = [{ label: "Person" }, { label: "Sent on" }, { label: "Bank" }, { label: "Amount", right: true }, { label: "Status" }];
  const phone = payouts.map((payout) => (
    <PhoneRow
      key={payout.id}
      title={<span className="font-medium">{payout.person}</span>}
      text={`${PAYOUT_KINDS[payout.kind]} #${payout.id}`}
      amount={payout.amount}
      day={payout.created_at}
    >
      <div>
        <PayoutProgress payout={payout} />
      </div>
      <PayoutBank payout={payout} />
    </PhoneRow>
  ));
  return (
    <ListTable title="Latest payouts to banks" columns={columns} empty={payouts.length === 0 ? "Nothing has gone to anybody's bank yet." : null} phone={phone}>
      {payouts.map((payout) => (
        <tr key={payout.id} className="hover:bg-muted/40">
          <td className="min-w-[9rem] px-4 py-3 pl-5">
            <span className="font-medium">{payout.person}</span>
            <span className="block text-xs text-muted-foreground">
              {PAYOUT_KINDS[payout.kind]} #{payout.id}
            </span>
          </td>
          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{shortDay(payout.created_at)}</td>
          <td className="min-w-[12rem] px-4 py-3">
            <PayoutBank payout={payout} />
          </td>
          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{cad(payout.amount)}</td>
          <td className={cn("px-4 py-3 pr-5", payoutNote(payout) && "min-w-[15rem]")}>
            <PayoutProgress payout={payout} />
          </td>
        </tr>
      ))}
    </ListTable>
  );
}

function PayoutProgress({ payout }: { payout: PayoutView }) {
  const pill = PAYOUT_PILLS[payout.status];
  const note = payoutNote(payout);
  return (
    <>
      <StatusPill tone={pill.tone} dot>
        {pill.label}
      </StatusPill>
      {payout.arrives_on ? <span className="mt-1 block text-xs text-muted-foreground">Expected {longDay(payout.arrives_on)}</span> : null}
      {note ? <span className="mt-1 block max-w-xs text-xs text-muted-foreground">{note}</span> : null}
    </>
  );
}

function PayoutBank({ payout }: { payout: PayoutView }) {
  return (
    <div className="text-muted-foreground">
      {payout.bank ? bankText(payout.bank) : "–"}
      {payout.reference ? <span className="block break-all font-mono text-[11px]">{payout.reference}</span> : null}
    </div>
  );
}
