"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Download, Landmark } from "lucide-react";
import parcelScan from "@/assets/photos/parcel-scan.webp";
import { PhotoEmptyState } from "@/components/brand/PhotoEmptyState";
import { TestModeNote, longDay } from "@/components/payments/paymentUi";
import { PayoutList, ShareList } from "@/components/payouts/MoneyLists";
import { PayoutTerms } from "@/components/payouts/PayoutTerms";
import { RegistrationCard } from "@/components/payouts/RegistrationCard";
import { WithdrawDialog } from "@/components/payouts/WithdrawDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { downloadStatement, getMyMoney, getPayoutState, refreshPayoutState } from "@/lib/payoutApi";
import { cad } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import type { PayoutState, PersonMoney, RegistrationStatus } from "@/types/payouts";

/** How often to look while Stripe checks somebody's details. */
const CHECK_MS = 10_000;

/** Registration, what the person earned from card payments, and the way to their bank. */
export function PayoutsPage() {
  const router = useRouter();
  const back = useSearchParams().get("registration");
  const [state, setState] = useState<PayoutState | null>(null);
  const [money, setMoney] = useState<PersonMoney | null>(null);
  const [linkExpired, setLinkExpired] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (state: Promise<PayoutState>) => {
    try {
      const [registration, mine] = await Promise.all([state, getMyMoney()]);
      setState(registration);
      setMoney(mine);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your payouts");
    }
  }, []);

  // Stripe sends people back here: finished ("return"), or because its page had expired ("again").
  useEffect(() => {
    if (back) {
      setLinkExpired(back === "again");
      router.replace("/payouts");
      void load(refreshPayoutState().catch(() => getPayoutState()));
    } else {
      void load(getPayoutState());
    }
    // Only on arrival: taking the word out of the address must not load everything again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const checking = state?.status === "in_review";
  useEffect(() => {
    if (!checking) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(refreshPayoutState());
    }, CHECK_MS);
    return () => window.clearInterval(timer);
  }, [checking, load]);

  if (!state || !money) {
    return (
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        {error ? <p className="text-sm text-danger">{error}</p> : <div className="h-72 animate-pulse rounded-2xl bg-muted" />}
      </div>
    );
  }
  if (!state.available || !state.applies) {
    return (
      <div className="px-4 pb-10 sm:px-6">
        <PhotoEmptyState
          photo={parcelScan}
          icon={Landmark}
          title={state.applies ? "Payouts are not open yet" : "Payouts are for sellers, drivers and Pit-Stop providers"}
          text={
            state.applies
              ? "MDTMS does not take card payments yet. You are paid the way you are now."
              : "Add one of these to your participant types to earn money through MDTMS."
          }
          action={state.applies ? { label: "Back to the dashboard", href: "/dashboard", variant: "outline" } : { label: "Choose participant types", href: "/welcome?edit=1" }}
        />
      </div>
    );
  }

  const registered = state.status === "active";
  // Nothing to show yet but the one thing to do.
  const isNew = state.status === "none" && money.shares.length === 0 && money.payouts.length === 0;
  const registration = (
    <RegistrationCard
      state={state}
      rules={money.rules}
      linkExpired={linkExpired}
      onChange={(next) => {
        setState(next);
        void load(getPayoutState());
      }}
    />
  );
  if (isNew) {
    return (
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        <TestModeNote mode={state.mode} />
        {registration}
      </div>
    );
  }
  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <TestModeNote mode={state.mode} />
      {registered ? null : registration}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <BalanceCard money={money} status={state.status} onWithdraw={() => setWithdrawing(true)} />
          <ShareList shares={money.shares} />
          <PayoutList payouts={money.payouts} />
        </div>
        <aside className="grid min-w-0 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          {registered ? registration : null}
          <StatementCard />
          {/* Before that, the terms are in the registration card. */}
          {state.terms_accepted ? (
            <Card>
              <CardHeader>
                <CardTitle>How payouts work</CardTitle>
              </CardHeader>
              <CardContent>
                <PayoutTerms rules={money.rules} boxed={false} />
              </CardContent>
            </Card>
          ) : null}
        </aside>
      </div>
      <WithdrawDialog
        open={withdrawing}
        mode={state.mode}
        onClose={() => setWithdrawing(false)}
        onSent={(payout) => {
          setWithdrawing(false);
          if (payout.status === "failed") showToast(payout.note ?? "Stripe could not send it.", "error");
          else showToast(`${cad(payout.amount)} is on its way to your bank.`, "success");
          void load(getPayoutState());
        }}
      />
    </div>
  );
}

/** One line under the available amount: why it is nothing, or when it goes out. */
function balanceNote({ balances, next_payout_on, needs_registration, rules }: PersonMoney, status: RegistrationStatus): string {
  if (status === "in_review") return "You can withdraw once Stripe has checked your details.";
  if (status === "incomplete" || status === "restricted") return "Finish your registration to receive your money.";
  if (status !== "active") return needs_registration ? "Money is waiting for you. Register to receive it." : "Register to receive money from card payments.";
  if (balances.available <= 0) return "Money shows up here once your jobs are done and released.";
  if (!next_payout_on) return "Send it to your bank when you like.";
  const small = balances.available < rules.minimum_payout ? ` once it is ${cad(rules.minimum_payout)} or more` : "";
  return `Goes to your bank by itself on ${longDay(next_payout_on, true)}${small}.`;
}

function BalanceCard({ money, status, onWithdraw }: { money: PersonMoney; status: RegistrationStatus; onWithdraw: () => void }) {
  const b = money.balances;
  const places: { label: string; amount: number; hint: string; always?: boolean }[] = [
    { label: "Pending", amount: b.pending, hint: "Jobs that are not finished, or not released yet", always: true },
    { label: "On hold", amount: b.on_hold, hint: "The System Admin is looking at the order" },
    { label: "On its way", amount: b.in_payout, hint: "Sent to your bank", always: true },
    { label: "Going back", amount: b.returning, hint: "Returned to a buyer" },
    { label: "Paid out", amount: b.paid, hint: "Arrived at your bank", always: true },
  ];
  return (
    <Card className="border-primary/40">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Available now</p>
            <p className="text-3xl font-bold tracking-tight tabular-nums">{cad(b.available)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{balanceNote(money, status)}</p>
          </div>
          {status === "active" ? (
            <Button size="lg" onClick={onWithdraw} disabled={b.available <= 0}>
              <Landmark className="h-4 w-4" /> Withdraw
            </Button>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border p-5 sm:grid-cols-3 sm:p-6">
          {places
            .filter((p) => p.always || p.amount > 0)
            .map((p) => (
              <div key={p.label}>
                <dt className="text-xs text-muted-foreground">{p.label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{cad(p.amount)}</dd>
                <dd className="text-[11px] leading-snug text-muted-foreground">{p.hint}</dd>
              </div>
            ))}
        </dl>
      </CardContent>
    </Card>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function StatementCard() {
  const [from, setFrom] = useState(() => dayOf(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => dayOf(new Date()));
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadStatement(from, to);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not make the statement", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Statement</CardTitle>
        <p className="text-sm text-muted-foreground">Every job and payout in a file for Excel or your bookkeeper.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">From</span>
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">To</span>
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <Button variant="outline" className="w-full" onClick={() => void download()} disabled={busy || !from || !to || from > to}>
          <Download className="h-4 w-4" /> {busy ? "Making the file…" : "Download"}
        </Button>
      </CardContent>
    </Card>
  );
}
