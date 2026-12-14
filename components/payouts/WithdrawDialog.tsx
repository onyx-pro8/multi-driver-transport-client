"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { TestModeNote, bankText } from "@/components/payments/paymentUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { getWithdrawOffer, sendWithdrawCode, withdraw } from "@/lib/payoutApi";
import { cad } from "@/lib/mdtmsLabels";
import type { PaymentMode, PayoutView, WithdrawOffer } from "@/types/payouts";

/**
 * Sends the person's available money to their bank: first what goes where,
 * then a code from their Safe Zone Patrol app or their password.
 */
export function WithdrawDialog({
  open,
  mode,
  onClose,
  onSent,
}: {
  open: boolean;
  mode: PaymentMode | null;
  onClose: () => void;
  onSent: (payout: PayoutView) => void;
}) {
  const [offer, setOffer] = useState<WithdrawOffer | null>(null);
  const [way, setWay] = useState<"code" | "password">("code");
  const [codeSent, setCodeSent] = useState(false);
  const [proof, setProof] = useState("");
  const [busy, setBusy] = useState<"code" | "withdraw" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setOffer(null);
    setCodeSent(false);
    setProof("");
    setError("");
    let alive = true;
    getWithdrawOffer()
      .then((next) => {
        if (!alive) return;
        setOffer(next);
        setWay(next.szp_linked ? "code" : "password");
        // People leave this page to read the code in the app; a phone may load it again when they come back.
        setCodeSent(next.code_waiting);
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : "Could not look up your money"));
    return () => {
      alive = false;
    };
  }, [open]);

  function change(next: "code" | "password") {
    setWay(next);
    setProof("");
    setError("");
  }

  async function sendCode() {
    setBusy("code");
    setError("");
    try {
      if ((await sendWithdrawCode()).sent) setCodeSent(true);
      else {
        change("password");
        setError("Your Safe Zone Patrol app could not be reached. Use your MDTMS password, or try again later.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code");
    } finally {
      setBusy(null);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setBusy("withdraw");
    setError("");
    try {
      onSent(await withdraw(way === "code" ? { code: proof.trim() } : { password: proof }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the withdrawal");
      setProof("");
    } finally {
      setBusy(null);
    }
  }

  const asking = way === "password" || codeSent;
  const ready = way === "code" ? /^\d{6}$/.test(proof.trim()) : proof !== "";

  return (
    <Modal open={open} onClose={onClose} labelledBy="withdraw-title" busy={busy !== null} className="max-w-md">
      <div className="space-y-5 overflow-y-auto p-6">
        <div>
          <h2 id="withdraw-title" className="text-lg font-semibold">
            Withdraw your money
          </h2>
          <p className="text-sm text-muted-foreground">Everything that is available goes to your bank in one payout.</p>
        </div>
        <TestModeNote mode={mode} />

        {!offer ? (
          error ? (
            <p className="text-sm text-danger">{error}</p>
          ) : (
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          )
        ) : offer.reason ? (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">{offer.reason}</p>
        ) : (
          <>
            <dl className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Amount</dt>
                <dd className="text-2xl font-bold tabular-nums">{cad(offer.amount)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">To</dt>
                <dd className="text-right font-medium">{offer.bank ? bankText(offer.bank) : "Your bank account at Stripe"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Fee</dt>
                <dd className="font-medium">{offer.fee > 0 ? cad(offer.fee) : "None"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Arrives</dt>
                <dd className="text-right font-medium">Usually in 1 to 4 business days</dd>
              </div>
            </dl>
            {offer.arriving > 0 ? (
              <p className="text-xs text-muted-foreground">
                Another {cad(offer.arriving)} is still on its way to your Stripe account. You can withdraw it later.
              </p>
            ) : null}

            <form onSubmit={(e) => void confirm(e)} className="space-y-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <ShieldCheck className="h-4 w-4 text-primary" /> Show that it is you
              </p>
              {asking ? (
                <label className="block space-y-1.5">
                  <span className="text-sm text-muted-foreground">
                    {way === "code" ? "The 6 digits MDTMS sent to your Safe Zone Patrol app" : "Your MDTMS password"}
                  </span>
                  <Input
                    key={way}
                    autoFocus
                    type={way === "code" ? "text" : "password"}
                    inputMode={way === "code" ? "numeric" : undefined}
                    autoComplete={way === "code" ? "one-time-code" : "current-password"}
                    maxLength={way === "code" ? 6 : 200}
                    value={proof}
                    onChange={(e) => setProof(way === "code" ? e.target.value.replace(/\D/g, "") : e.target.value)}
                    className={way === "code" ? "h-12 text-center text-xl font-semibold tracking-[0.4em]" : undefined}
                  />
                </label>
              ) : (
                <Button type="button" className="w-full" onClick={() => void sendCode()} disabled={busy !== null}>
                  {busy === "code" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Send a code to my Safe Zone Patrol app
                </Button>
              )}
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              ) : null}
              {asking ? (
                <Button type="submit" className="w-full" disabled={!ready || busy !== null}>
                  {busy === "withdraw" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Send {cad(offer.amount)} to my bank
                </Button>
              ) : null}
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                {way === "code" && codeSent ? (
                  <button type="button" onClick={() => void sendCode()} disabled={busy !== null} className="font-medium text-primary hover:underline">
                    Send another code
                  </button>
                ) : null}
                {offer.szp_linked ? (
                  <button
                    type="button"
                    onClick={() => change(way === "code" ? "password" : "code")}
                    disabled={busy !== null}
                    className="font-medium text-primary hover:underline"
                  >
                    {way === "code" ? "Use my MDTMS password instead" : "Use a code from my Safe Zone Patrol app instead"}
                  </button>
                ) : null}
              </div>
            </form>
          </>
        )}
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy !== null}>
          {offer?.reason || (!offer && error) ? "Close" : "Not now"}
        </Button>
      </div>
    </Modal>
  );
}
