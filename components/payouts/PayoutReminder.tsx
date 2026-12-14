"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Landmark } from "lucide-react";
import { longDay } from "@/components/payments/paymentUi";
import { useAuth } from "@/hooks/useAuth";
import { usePayoutState } from "@/hooks/usePayoutState";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type { PayoutState } from "@/types/payouts";

/** What being unregistered means for the role in use. */
const WITHOUT: Partial<Record<UserRole, string>> = {
  driver: "you are not offered deliveries",
  pitstop: "your Pit-Stop storage is not offered",
  sender: "buyers can only pick up your items and pay cash",
};

export interface Reminder {
  /** Work has stopped already. */
  urgent: boolean;
  text: string;
  action: string;
}

/** What the person should know about their registration now, or null when there is nothing to do. */
export function payoutReminder(state: PayoutState, role: UserRole): Reminder | null {
  if (state.status === "active") {
    if (!state.due_by) return null;
    return {
      urgent: false,
      text: `Stripe needs more details from you before ${longDay(state.due_by)}. Without them it stops your payouts.`,
      action: "See what to do",
    };
  }
  if (!state.deadline) return null;
  const without = WITHOUT[role] ?? "you cannot take MDTMS work";
  if (state.status === "in_review") {
    return state.blocked
      ? { urgent: false, text: `Stripe is checking your registration. Until that is done, ${without}.`, action: "Open Payouts" }
      : null;
  }
  const started = state.status !== "none";
  return state.blocked
    ? {
        urgent: true,
        text: `Until you ${started ? "finish your payout registration" : "register for payouts"}, ${without}.`,
        action: started ? "Finish now" : "Register now",
      }
    : {
        urgent: false,
        text: `${started ? "Finish your payout registration" : "Register for payouts"} before ${longDay(state.deadline)}. After that, ${without}.`,
        action: started ? "Finish" : "Register",
      };
}

/** A line on top of every signed-in page while the person still has to register for payouts. */
export function PayoutReminder() {
  const { user } = useAuth();
  const pathname = usePathname();
  const state = usePayoutState();
  const reminder = user && state ? payoutReminder(state, user.role) : null;
  if (!reminder || pathname === "/payouts") return null;
  return (
    <div className="px-4 pb-4 sm:px-6">
      <Link
        href="/payouts"
        className={cn(
          "group flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-4 py-3 text-sm",
          reminder.urgent
            ? "bg-red-500/10 text-red-800 dark:text-red-200"
            : "bg-amber-500/10 text-amber-900 dark:text-amber-200",
        )}
      >
        <Landmark className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-60">{reminder.text}</span>
        <span className="inline-flex items-center gap-1 font-semibold group-hover:underline">
          {reminder.action} <ArrowRight className="h-4 w-4" />
        </span>
      </Link>
    </div>
  );
}
