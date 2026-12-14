"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Loader2, Scale } from "lucide-react";
import { SectionTitle } from "@/components/admin/adminUi";
import { REFUND_PILLS, sentence, shortDay } from "@/components/payments/paymentUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { Textarea } from "@/components/ui/textarea";
import { cad } from "@/lib/mdtmsLabels";
import { decideMoney, getOrderMoney, holdMoney, letThemKeep, liftHold, refundPaidOtherwise } from "@/lib/paymentAdminApi";
import { showToast } from "@/lib/toast";
import { cn, formatDate } from "@/lib/utils";
import type { OrderHold, OrderMoney, ShareMoney, TakenMoney } from "@/types/paymentAdmin";

const SETTLING_MS = 4_000;
const failure = (err: unknown) => (err instanceof Error ? err.message : "Could not save");

/** A question that needs a few words before something happens to the money. */
interface Question {
  title: string;
  text: string;
  label: string;
  placeholder: string;
  button: string;
  shortest: number;
  longest: number;
  done: string;
  run: (answer: string) => Promise<OrderMoney>;
}

/**
 * System Admin: whose money an order paid by card is, and what happens to it
 * when something went wrong. Nothing is shown before the buyer has paid.
 */
export function OrderMoneyCard({ orderId, refreshSignal, onChanged }: { orderId: number; refreshSignal: string; onChanged: () => void }) {
  const [money, setMoney] = useState<OrderMoney | null>(null);
  const [error, setError] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);

  const load = useCallback(async () => {
    try {
      setMoney(await getOrderMoney(orderId));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the money of this order");
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load, refreshSignal]);

  // Right after a cancellation the server first gives back what belongs to the buyer anyway.
  const settling = Boolean(money?.blocked) && !money?.disputes.some((d) => !d.outcome);
  useEffect(() => {
    if (!settling) return;
    const timer = window.setInterval(() => void load(), SETTLING_MS);
    return () => window.clearInterval(timer);
  }, [settling, load]);

  if (!money) return error ? <p className="text-sm text-danger">{error}</p> : null;

  function changed(next: OrderMoney, text: string) {
    setMoney(next);
    setDeciding(false);
    setQuestion(null);
    showToast(text, "success");
    onChanged();
  }

  async function keep(taken: TakenMoney) {
    if (!window.confirm(`${taken.person} keeps ${cad(taken.amount)}, and MDTMS pays it. Go on?`)) return;
    try {
      changed(await letThemKeep(taken.id), `${taken.person} keeps the money.`);
    } catch (err) {
      showToast(failure(err), "error");
    }
  }

  const openHolds = money.holds.filter((hold) => !hold.lifted_at);
  const lift = (hold: OrderHold) =>
    setQuestion({
      title: "Lift this hold?",
      text: `${hold.kind === "buyer" ? "The buyer reads your answer. " : ""}The money is then passed on at its usual time.`,
      label: "What did you decide?",
      placeholder: "For example: the photos show good apples",
      button: "Lift the hold",
      shortest: 3,
      longest: 900,
      done: "The hold is lifted.",
      run: (answer) => liftHold(hold.id, answer),
    });
  const hold = () =>
    setQuestion({
      title: "Put the money on hold?",
      text: "What is not passed on yet waits until you lift the hold. The people who wait for it read your reason.",
      label: "Why?",
      placeholder: "For example: the buyer called, two boxes are missing",
      button: "Put on hold",
      shortest: 5,
      longest: 900,
      done: "The money is on hold.",
      run: (answer) => holdMoney(orderId, answer),
    });
  const paidAnotherWay = (refundId: number, amount: number) =>
    setQuestion({
      title: `Did you pay ${cad(amount)} another way?`,
      text: "The buyer's bank did not take the refund. Pay the buyer yourself first, then say here how. The buyer reads it.",
      label: "How did you pay?",
      placeholder: "For example: Interac e-Transfer on December 14",
      button: "Yes, it is paid",
      shortest: 3,
      longest: 500,
      done: "Saved. The buyer has been told.",
      run: (answer) => refundPaidOtherwise(refundId, answer),
    });

  // A cancelled order cannot wait: what is left goes to the people only after the decision.
  const mustDecide = money.waiting_for === "cancelled" && !money.blocked;
  const needsYou = (money.waiting_for && !money.blocked) || money.refunds.some((refund) => refund.status === "failed");
  const canDecide = !money.blocked && money.limit > 0;
  const canHold = openHolds.length === 0 && money.shares.some((s) => s.status === "working" || s.status === "ready");
  return (
    <Card className={cn((needsYou || money.blocked) && "border-amber-500/40")}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <SectionTitle icon={Scale} title="Money of this order" hint="What the buyer paid, whose it is, and what can be given back." />
        {needsYou ? (
          <StatusPill tone="waiting" dot>
            Needs you
          </StatusPill>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-5">
        <Facts money={money} />
        <Situation money={money} openHolds={openHolds} onLift={lift} onPaid={paidAnotherWay} />
        <Shares money={money} openHolds={openHolds} />
        {mustDecide || deciding ? (
          <DecisionForm
            // A new form when the amounts behind it have changed.
            key={`${money.limit}-${money.target}-${money.taken.length}`}
            orderId={orderId}
            money={money}
            openHolds={openHolds.length > 0}
            onDone={changed}
            onCancel={mustDecide ? null : () => setDeciding(false)}
          />
        ) : canDecide || canHold ? (
          <div className="flex flex-wrap gap-2">
            {canDecide ? (
              <Button variant={money.waiting_for ? "primary" : "outline"} onClick={() => setDeciding(true)}>
                {money.target === "loss" ? "Take it from the shares" : "Give money back"}
              </Button>
            ) : null}
            {canHold ? (
              <Button variant="outline" onClick={hold}>
                Put on hold
              </Button>
            ) : null}
          </div>
        ) : null}
        <History money={money} onKeep={(taken) => void keep(taken)} />
      </CardContent>
      {question ? (
        <QuestionDialog question={question} onClose={() => setQuestion(null)} onDone={(next) => changed(next, question.done)} />
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// What there is
// ---------------------------------------------------------------------------

function Facts({ money }: { money: OrderMoney }) {
  const facts: { label: string; value: string; hint?: string; bad?: boolean }[] = [
    { label: "Buyer paid", value: cad(money.paid), hint: money.paid_at ? `on ${shortDay(money.paid_at)}` : undefined },
    { label: "Went back", value: cad(money.refunded) },
    { label: "Stripe took", value: money.stripe_fee == null ? "–" : cad(money.stripe_fee), hint: money.stripe_fee == null ? "not known yet" : undefined },
    { label: "MDTMS's fee", value: cad(money.platform.fee) },
    ...(money.platform.lost > 0 ? [{ label: "MDTMS lost", value: cad(money.platform.lost), bad: true }] : []),
  ];
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt className="text-xs text-muted-foreground">{fact.label}</dt>
          <dd className={cn("font-semibold tabular-nums", fact.bad && "text-danger")}>{fact.value}</dd>
          {fact.hint ? <dd className="text-xs text-muted-foreground">{fact.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Why the money waits, and for whom. */
function Situation({
  money,
  openHolds,
  onLift,
  onPaid,
}: {
  money: OrderMoney;
  openHolds: OrderHold[];
  onLift: (hold: OrderHold) => void;
  onPaid: (refundId: number, amount: number) => void;
}) {
  const dispute = money.disputes.find((d) => d.outcome !== "won");
  const texts: string[] = [];
  if (money.blocked) texts.push(money.blocked);
  if (dispute && !dispute.outcome) {
    texts.push(
      `The bank says: ${dispute.reason}. Answer on Stripe's website${dispute.answer_by ? ` before ${formatDate(dispute.answer_by)}` : ""}, with the number ${dispute.reference}.`,
    );
  }
  if (!money.blocked && money.waiting_for === "cancelled") {
    texts.push(
      "The order was cancelled after the goods had left. Decide what the buyer gets back: what nobody has earned yet is filled in below. The rest goes to the people right away.",
    );
  }
  if (money.waiting_for === "dispute") {
    texts.push(
      `The bank gave the buyer the payment back, so MDTMS lost ${cad(money.platform.lost)}. Take it from the shares that are still here, or lift the hold and MDTMS pays it.`,
    );
  }
  // A hold because of a dispute says the same as the dispute itself.
  const holds = openHolds.filter((hold) => hold.kind !== "dispute" || !dispute || dispute.outcome);
  const failed = money.refunds.filter((refund) => refund.status === "failed");
  if (texts.length === 0 && holds.length === 0 && failed.length === 0) return null;
  return (
    <div className="space-y-3 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100">
      {texts.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {failed.map((refund) => (
        <div key={refund.id} className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-medium">{cad(refund.amount)} did not reach the buyer</p>
            <p>The buyer&apos;s bank did not take the refund. Pay the buyer another way, then say so here.</p>
          </div>
          <Button size="sm" variant="outline" className="bg-card" onClick={() => onPaid(refund.id, refund.amount)}>
            I paid the buyer
          </Button>
        </div>
      ))}
      {holds.map((hold) => {
        const share = money.shares.find((s) => s.id === hold.allocation_id);
        return (
          <div key={hold.id} className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-60">
              <p className="font-medium">{share ? `The share of ${share.payee.name} is on hold` : "The money is on hold"}</p>
              <p className="break-words">{hold.reason}</p>
              <p className="text-xs opacity-80">
                {hold.created_by ? `${hold.created_by} · ` : ""}
                {formatDate(hold.created_at)}
              </p>
            </div>
            {/* A cancelled order is settled with the decision below, which lifts its holds too. */}
            {money.waiting_for === "cancelled" ? null : (
              <Button size="sm" variant="outline" className="bg-card" onClick={() => onLift(hold)}>
                Lift the hold
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function sharePill(share: ShareMoney, held: boolean): { tone: StatusTone; label: string } {
  switch (share.status) {
    case "working":
      return { tone: "neutral", label: "Job not finished" };
    case "ready":
      if (held) return { tone: "danger", label: "On hold" };
      if (!share.payee.registered) return { tone: "waiting", label: "Waits for registration" };
      return { tone: "waiting", label: share.release_at && new Date(share.release_at) > new Date() ? `Goes out ${shortDay(share.release_at)}` : "Goes out soon" };
    case "releasing":
      return { tone: "transit", label: "Being sent" };
    case "released":
      return { tone: "done", label: `Sent${share.released_at ? ` ${shortDay(share.released_at)}` : ""}` };
    default:
      return { tone: "neutral", label: "Nothing left" };
  }
}

function PayeeLink({ share }: { share: ShareMoney }) {
  return (
    <>
      <Link href={`/admin/users/${share.payee.id}`} className="font-medium hover:text-primary hover:underline">
        {share.payee.name}
      </Link>
      <span className="block text-xs text-muted-foreground">{share.label}</span>
    </>
  );
}

function Shares({ money, openHolds }: { money: OrderMoney; openHolds: OrderHold[] }) {
  const rows = money.shares.map((share) => ({
    share,
    pill: sharePill(share, openHolds.some((hold) => hold.allocation_id === null || hold.allocation_id === share.id)),
  }));
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {/* On a phone: one block for each person, so nothing hides behind the edge. */}
      <ul className="divide-y divide-border text-sm sm:hidden">
        {rows.map(({ share, pill }) => (
          <li key={share.id} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <PayeeLink share={share} />
              </div>
              <p className="shrink-0 font-semibold tabular-nums">{cad(share.left)}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusPill tone={pill.tone} dot>
                {pill.label}
              </StatusPill>
              <span className="text-xs text-muted-foreground">
                Buyer paid {cad(share.paid)}
                {share.given_back > 0 ? `, got ${cad(share.given_back)} back` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm sm:table">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Share</th>
            <th className="px-4 py-2 text-right font-medium">Buyer paid</th>
            <th className="px-4 py-2 text-right font-medium">Given back</th>
            <th className="px-4 py-2 text-right font-medium">They get</th>
            <th className="px-4 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ share, pill }) => (
            <tr key={share.id}>
              <td className="px-4 py-3">
                <PayeeLink share={share} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{cad(share.paid)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                {share.given_back > 0 ? cad(share.given_back) : <span className="text-muted-foreground">–</span>}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{cad(share.left)}</td>
              <td className="px-4 py-3">
                <StatusPill tone={pill.tone} dot>
                  {pill.label}
                </StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Deciding
// ---------------------------------------------------------------------------

interface Line {
  id: number | null;
  person: string;
  label: string;
  /** In cents, like everything that is added up here. */
  most: number;
  hint: string | null;
  locked: boolean;
  suggested: number;
}

const cents = (amount: number) => Math.round(amount * 100);

/** Where the money of a share that was already passed on comes from. */
function releasedHint(share: ShareMoney, loss: boolean): string | null {
  if (share.status !== "released") return null;
  if (share.can_take_back >= share.most) return "Taken back from their Stripe account.";
  if (share.can_take_back === 0) return loss ? "They have withdrawn it already." : "They have withdrawn it already, so MDTMS pays this.";
  return loss
    ? `${cad(share.can_take_back)} is still in their Stripe account.`
    : `${cad(share.can_take_back)} is still in their Stripe account. MDTMS pays the rest.`;
}

function linesOf(money: OrderMoney): Line[] {
  const loss = money.target === "loss";
  const shares = money.shares.map((share) => ({
    id: share.id,
    person: share.payee.name,
    label: share.label,
    // MDTMS's loss can only be covered with money that is still there.
    most: cents(loss && share.status === "released" ? share.can_take_back : share.most),
    hint: share.status === "releasing" ? "It is being sent right now. Try again in ten minutes." : releasedHint(share, loss),
    locked: share.status === "releasing",
    suggested: cents(share.suggested),
  }));
  const fee = { id: null, person: "MDTMS", label: "The fee", most: cents(money.platform.fee), hint: null, locked: false, suggested: cents(money.platform.suggested) };
  return [...shares, ...(loss ? [] : [fee])].filter((line) => line.most > 0);
}

function DecisionForm({
  orderId,
  money,
  openHolds,
  onDone,
  onCancel,
}: {
  orderId: number;
  money: OrderMoney;
  openHolds: boolean;
  onDone: (next: OrderMoney, text: string) => void;
  /** Null when a decision has to be made. */
  onCancel: (() => void) | null;
}) {
  const lines = linesOf(money);
  const loss = money.target === "loss";
  const cancelled = money.waiting_for === "cancelled";
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((line) => [String(line.id), line.suggested > 0 ? (line.suggested / 100).toFixed(2) : ""])),
  );
  const [reason, setReason] = useState("");
  const [releaseRest, setReleaseRest] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const typed = lines.map((line) => {
    const text = amounts[String(line.id)]?.trim() ?? "";
    const value = text === "" ? 0 : Number(text) * 100;
    // A hair's breadth for amounts such as 18.4 * 100.
    const wrong = !Number.isFinite(value) || value < 0 || value > line.most + 0.001 || Math.abs(value - Math.round(value)) > 0.001;
    return { line, value: wrong ? 0 : Math.round(value), wrong };
  });
  const total = typed.reduce((sum, t) => sum + t.value, 0);
  const wrong = typed.some((t) => t.wrong);
  const tooMuch = total > cents(money.limit);
  const back = loss ? 0 : total + cents(money.unused);
  const amount = (loss ? total : back) / 100;
  const frees = openHolds && releaseRest && !cancelled;
  const ready = !wrong && !tooMuch && reason.trim().length >= 5 && (total > 0 || cancelled || frees);

  async function decide(event: FormEvent) {
    event.preventDefault();
    const what = amount <= 0 ? (loss ? "Nothing is taken." : "The buyer gets nothing back.") : loss ? `${cad(amount)} is taken from the shares.` : `${cad(amount)} goes back to the buyer.`;
    const rest = cancelled ? " The rest goes to the people right away." : frees ? " The rest is passed on at its usual time." : "";
    if (!window.confirm(`${what}${rest} This cannot be undone. Go on?`)) return;
    setBusy(true);
    setError("");
    try {
      const next = await decideMoney(orderId, {
        lines: typed.filter((t) => t.value > 0).map((t) => ({ share_id: t.line.id, amount: t.value / 100 })),
        reason: reason.trim(),
        release_rest: cancelled || frees,
      });
      onDone(next, "Saved. Everybody it concerns has been told.");
    } catch (err) {
      setError(failure(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void decide(e)} className="space-y-4 rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{loss ? "Who pays what MDTMS lost?" : "What does the buyer get back?"}</p>
        {loss ? null : (
          <button
            type="button"
            className="text-xs font-medium text-primary hover:underline"
            onClick={() => setAmounts(Object.fromEntries(lines.map((line) => [String(line.id), line.locked ? "" : (line.most / 100).toFixed(2)])))}
          >
            Fill in everything
          </button>
        )}
      </div>
      {lines.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is left to take from anybody.</p> : null}
      <ul className="space-y-3">
        {typed.map(({ line, wrong: bad }) => (
          <li key={String(line.id)} className="grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3">
            <div className="min-w-0 pt-1.5">
              <p className="text-sm font-medium">{line.person}</p>
              <p className="text-xs text-muted-foreground">
                {line.label} · up to {cad(line.most / 100)}
              </p>
              {line.hint ? <p className="text-xs text-muted-foreground">{line.hint}</p> : null}
              {bad ? <p className="text-xs text-danger">Use an amount up to {cad(line.most / 100)}.</p> : null}
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">CA$</span>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={line.most / 100}
                step={0.01}
                placeholder="0.00"
                value={amounts[String(line.id)] ?? ""}
                onChange={(e) => setAmounts((all) => ({ ...all, [String(line.id)]: e.target.value }))}
                disabled={busy || line.locked}
                aria-label={`Amount from ${line.person}, ${line.label}`}
                className="pl-12 text-right tabular-nums"
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-start justify-between gap-4 border-t border-border pt-3 text-sm">
        <div>
          <p className="font-semibold">{loss ? "Taken from the shares" : "The buyer gets back"}</p>
          {money.unused > 0 ? <p className="text-xs text-muted-foreground">{cad(money.unused)} of it is storage that was not used</p> : null}
          {loss ? <p className="text-xs text-muted-foreground">MDTMS lost {cad(money.limit)}</p> : null}
          {tooMuch ? <p className="text-xs text-danger">That is more than {cad(money.limit)}.</p> : null}
        </div>
        <p className="text-lg font-bold tabular-nums">{cad(amount)}</p>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Why?</span>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          maxLength={500}
          disabled={busy}
          placeholder={`For example: ${cancelled ? "the van broke down and the goods were spoiled" : "half of the apples were brown"}`}
        />
        <span className="block text-xs text-muted-foreground">
          {loss ? "The people who get less read this." : "The buyer and the people who get less read this."}
        </span>
      </label>
      {openHolds && !cancelled ? (
        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <Checkbox checked={releaseRest} onChange={(e) => setReleaseRest(e.target.checked)} disabled={busy} className="mt-0.5" />
          Lift the hold, so that what is left is passed on at its usual time.
        </label>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ready || busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {amount > 0
            ? `${loss ? "Take" : "Give back"} ${cad(amount)}`
            : frees
              ? "Pass everything on"
              : cancelled
                ? "Give nothing back"
                : loss
                  ? "Take it"
                  : "Give it back"}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// What happened
// ---------------------------------------------------------------------------

interface Happening {
  key: string;
  at: string;
  title: string;
  text?: string | null;
  pill?: { tone: StatusTone; label: string };
  extra?: ReactNode;
}

const HOLD_TITLES: Record<OrderHold["kind"], string> = {
  buyer: "The buyer reported a problem",
  pitstop: "A Pit-Stop reported a problem",
  dispute: "On hold because of a dispute",
  admin: "Put on hold",
  leg: "A driver's part was not clear",
};

/** "CA$30.50 less for Sally Seller". */
function takenText(taken: TakenMoney): string {
  const amount = cad(taken.amount);
  if (taken.person === null) return `${amount} of MDTMS's fee`;
  if (taken.status === "given_up") return `${taken.person} keeps ${amount}, and MDTMS paid it`;
  if (taken.source === "platform") return `${amount} paid by MDTMS, because ${taken.person} had withdrawn it`;
  if (taken.source === "transfer") return taken.status === "done" ? `${amount} taken back from ${taken.person}` : `${amount} is being taken back from ${taken.person}`;
  return `${amount} less for ${taken.person}`;
}

function History({ money, onKeep }: { money: OrderMoney; onKeep: (taken: TakenMoney) => void }) {
  // Everything that was taken with one decision was saved at the same moment.
  const decisions = new Map<string, TakenMoney[]>();
  for (const taken of money.taken) decisions.set(taken.created_at, [...(decisions.get(taken.created_at) ?? []), taken]);
  const reasons = new Set(money.taken.map((taken) => taken.reason));

  const happenings: Happening[] = [
    ...Array.from(decisions, ([at, taken]) => ({
      key: `decision-${at}`,
      at,
      title: "You decided",
      text: taken[0].reason,
      extra: (
        <ul className="mt-1 space-y-1">
          {taken.map((t) => (
            <li key={t.id} className="text-xs text-muted-foreground">
              {takenText(t)}
              {t.status === "taking" ? (
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <span>{t.problem ? `Stripe does not give it back yet: ${t.problem}` : "Waiting for Stripe."}</span>
                  <button type="button" className="font-medium text-primary hover:underline" onClick={() => onKeep(t)}>
                    Let them keep it
                  </button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ),
    })),
    ...money.refunds.map((refund) => ({
      key: `refund-${refund.id}`,
      at: refund.created_at,
      title: `${cad(refund.amount)} back to the buyer`,
      text: [
        refund.reason && !reasons.has(refund.reason) ? refund.reason : null,
        refund.status === "failed" ? "The buyer's bank did not take it." : refund.note,
      ]
        .filter((text): text is string => Boolean(text))
        .map(sentence)
        .join(" "),
      pill: REFUND_PILLS[refund.status],
    })),
    ...money.disputes.map((dispute) => ({
      key: `dispute-${dispute.id}`,
      at: dispute.created_at,
      title: `The buyer's bank disputes ${cad(dispute.amount)}`,
      text: `${sentence(dispute.reason)} Stripe's number: ${dispute.reference}`,
      pill:
        dispute.outcome === "won"
          ? ({ tone: "success", label: "Decided for MDTMS" } as const)
          : dispute.outcome === "lost"
            ? ({ tone: "danger", label: "Decided for the buyer" } as const)
            : ({ tone: "waiting", label: "The bank is looking" } as const),
    })),
    // Open holds are shown above.
    ...money.holds
      .filter((hold) => hold.lifted_at && hold.kind !== "dispute")
      .map((hold) => ({
        key: `hold-${hold.id}`,
        at: hold.created_at,
        title: HOLD_TITLES[hold.kind],
        text: hold.reason,
        extra: (
          <p className="mt-1 text-xs text-muted-foreground">
            Lifted {formatDate(hold.lifted_at!)}
            {hold.lifted_by ? ` by ${hold.lifted_by}` : ""}
            {hold.lift_note ? `: ${hold.lift_note}` : ""}
          </p>
        ),
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (happenings.length === 0) return null;
  return (
    <div className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">What happened</p>
      <ol className="space-y-3">
        {happenings.map((item) => (
          <li key={item.key} className="flex gap-3">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium">{item.title}</p>
                {item.pill ? <StatusPill tone={item.pill.tone}>{item.pill.label}</StatusPill> : null}
              </div>
              {item.text ? <p className="break-words text-sm text-muted-foreground">{item.text}</p> : null}
              {item.extra}
              <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(item.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function QuestionDialog({ question, onClose, onDone }: { question: Question; onClose: () => void; onDone: (next: OrderMoney) => void }) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onDone(await question.run(answer.trim()));
    } catch (err) {
      setError(failure(err));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy="money-question" busy={busy} className="max-w-md">
      <form onSubmit={(e) => void send(e)} className="space-y-5 overflow-y-auto p-6">
        <div className="space-y-1">
          <h2 id="money-question" className="text-lg font-semibold">
            {question.title}
          </h2>
          <p className="text-sm text-muted-foreground">{question.text}</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{question.label}</span>
          <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={3} maxLength={question.longest} placeholder={question.placeholder} />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || answer.trim().length < question.shortest}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {question.button}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
