"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import { ExternalLink, Loader2, RefreshCw } from "lucide-react";
import driverPhoto from "@/assets/photos/driver-window.webp";
import pitstopPhoto from "@/assets/photos/pitstop-checkin.webp";
import sellerPhoto from "@/assets/photos/seller-packing.webp";
import { bankText } from "@/components/payments/paymentUi";
import { PayoutTerms } from "@/components/payouts/PayoutTerms";
import { payoutReminder } from "@/components/payouts/PayoutReminder";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { useAuth } from "@/hooks/useAuth";
import { startSzpLogin } from "@/lib/auth";
import { openStripePage, refreshPayoutState, startRegistration } from "@/lib/payoutApi";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type { PayoutRules, PayoutState, RegistrationStatus } from "@/types/payouts";

const PHOTOS: Partial<Record<UserRole, StaticImageData>> = { driver: driverPhoto, pitstop: pitstopPhoto, sender: sellerPhoto };

const PILLS: Record<RegistrationStatus, { tone: StatusTone; label: string }> = {
  none: { tone: "neutral", label: "Not registered" },
  incomplete: { tone: "waiting", label: "Not finished" },
  in_review: { tone: "transit", label: "Being checked" },
  active: { tone: "success", label: "Registered" },
  restricted: { tone: "danger", label: "Needs attention" },
  closed: { tone: "danger", label: "Closed" },
};

interface Copy {
  title: string;
  text: string;
  /** Opens Stripe's registration, or its page for people who are registered. */
  action?: { label: string; opens: "registration" | "page" };
}

function copyFor(state: PayoutState): Copy {
  const missing = state.due_count === 1 ? "1 more detail" : state.due_count > 1 ? `${state.due_count} more details` : "a few more details";
  switch (state.status) {
    case "incomplete":
      return state.details_submitted
        ? {
            title: `Stripe needs ${missing} from you`,
            text: "You can be paid again as soon as Stripe has it. What you filled in before is kept.",
            action: { label: "Continue on Stripe", opens: "registration" },
          }
        : {
            title: "Finish your registration",
            text: "Stripe keeps what you have filled in. Go on where you stopped.",
            action: { label: "Continue on Stripe", opens: "registration" },
          };
    case "in_review":
      return {
        title: "Stripe is checking your details",
        text: "You do not have to wait here: MDTMS tells you when it is done.",
      };
    case "active":
      return {
        title: "You are registered for payouts",
        text: state.bank ? `Your money goes to ${bankText(state.bank)}.` : "Your money goes to the bank account you gave Stripe.",
        action: state.due_by
          ? { label: "Give the details on Stripe", opens: "registration" }
          : { label: "Change my bank account or details", opens: "page" },
      };
    case "restricted":
      return {
        title: "Stripe needs something from you",
        text: `It has stopped your payouts${state.due_count > 0 ? ` and asks for ${missing}` : ". Its page says why"}. Your money is kept for you.`,
        action: { label: "Continue on Stripe", opens: "registration" },
      };
    case "closed":
      return {
        title: "Your Stripe account is closed",
        text: "Register again to receive payouts. Your money is kept for you.",
        action: { label: "Register on Stripe", opens: "registration" },
      };
    default:
      return {
        title: "Register to be paid to your bank account",
        text: "Buyers pay by card, and MDTMS sends your part to your bank. The payment company Stripe checks who you are on its own secure page, so have your ID and bank details ready. MDTMS only gets to see the name of your bank and the last 4 digits of your account.",
        action: { label: "Register on Stripe", opens: "registration" },
      };
  }
}

/** Where the person stands with their registration, and the one thing to do next. */
export function RegistrationCard({
  state,
  rules,
  linkExpired,
  onChange,
}: {
  state: PayoutState;
  rules: PayoutRules | null;
  /** Stripe sent the person back because its page was opened too late or twice. */
  linkExpired: boolean;
  onChange: (state: PayoutState) => void;
}) {
  const { user } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const copy = copyFor(state);
  const pill = PILLS[state.status];
  const starting = state.status === "none" || state.status === "closed";
  const photo = starting || state.status === "incomplete" ? PHOTOS[user?.role ?? "driver"] ?? driverPhoto : null;
  const needsTerms = !state.terms_accepted && copy.action?.opens === "registration" && !state.needs_szp;
  const reminder = user ? payoutReminder(state, user.role) : null;

  /** Leaves for another site. The button stays busy until the browser has gone there. */
  async function leave(address: () => Promise<{ url: string }>) {
    setBusy(true);
    try {
      window.location.assign((await address()).url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open Stripe", "error");
      setBusy(false);
    }
  }

  async function connectSzp() {
    setBusy(true);
    try {
      await startSzpLogin("/payouts");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open Safe Zone Patrol", "error");
      setBusy(false);
    }
  }

  async function checkAgain() {
    setBusy(true);
    try {
      onChange(await refreshPayoutState());
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not ask Stripe", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className={cn(photo && "grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
        {photo ? (
          <div className="relative h-40 md:h-auto md:min-h-[300px]">
            <Image
              src={photo}
              alt=""
              fill
              placeholder="blur"
              // Wide photos in a tall box: the browser needs more pixels than the box is wide.
              sizes="(min-width: 768px) 1100px, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}
        <div className={cn("flex flex-col items-start justify-center gap-3", photo ? "p-6 sm:p-8" : "p-5")}>
          <StatusPill tone={pill.tone} dot>
            {pill.label}
          </StatusPill>
          <div className="space-y-1.5">
            <h2 className={cn("font-semibold", photo ? "text-xl" : "text-base")}>
              {state.needs_szp ? "Connect Safe Zone Patrol first" : copy.title}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              {state.needs_szp
                ? `Sign in once with the Safe Zone Patrol account that uses ${user?.email ?? "your email address"}. Then register for payouts here.`
                : copy.text}
            </p>
          </div>

          {linkExpired && copy.action?.opens === "registration" ? (
            <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              Stripe&apos;s page had expired. Press the button to open a new one.
            </p>
          ) : null}
          {reminder ? (
            <p
              className={cn(
                "rounded-xl px-3 py-2 text-xs",
                reminder.urgent ? "bg-red-500/10 text-red-800 dark:text-red-200" : "bg-amber-500/10 text-amber-900 dark:text-amber-200",
              )}
            >
              {reminder.text}
            </p>
          ) : null}
          {state.exempt && state.status !== "active" ? (
            <p className="text-xs text-muted-foreground">
              The System Admin lets you work without registering. You still have to register to receive card payments.
            </p>
          ) : null}

          {needsTerms ? (
            <div className="w-full max-w-xl space-y-3">
              <PayoutTerms rules={rules} />
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <Checkbox checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5" />
                I have read the payout terms and accept them.
              </label>
            </div>
          ) : null}

          {state.needs_szp ? (
            <Button size="lg" onClick={() => void connectSzp()} disabled={busy}>
              {busy ? "Opening Safe Zone Patrol…" : "Continue with Safe Zone Patrol"}
            </Button>
          ) : copy.action ? (
            <Button
              size={photo ? "lg" : "md"}
              variant={copy.action.opens === "page" ? "outline" : "primary"}
              className={cn(!photo && "h-auto min-h-10 w-full py-2")}
              onClick={() =>
                void leave(copy.action!.opens === "page" ? openStripePage : () => startRegistration(needsTerms && accepted))
              }
              disabled={busy || (needsTerms && !accepted)}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4 shrink-0" />}
              {copy.action.label}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void checkAgain()} disabled={busy}>
              <RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} /> Check again
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
