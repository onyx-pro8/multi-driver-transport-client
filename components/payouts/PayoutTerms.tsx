import { hoursText } from "@/components/payments/paymentUi";
import { cad } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { PayoutRules } from "@/types/payouts";

/** Where people ask about a decision. Optional, see .env.local.example. */
const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "").trim();

const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** "9:00 in the morning": the hour of the payout run. */
const hourText = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function paidOut(r: PayoutRules): string {
  const bank = "It costs you nothing. Banks usually take 1 to 4 business days, and longer around holidays.";
  return r.weekly_payouts
    ? `Every ${capitalized(r.payout_weekday)} at ${hourText(r.payout_hour)} (Toronto time) everything that is available goes to your bank, from ${cad(r.minimum_payout)}. You can also withdraw it yourself before that. ${bank}`
    : `You withdraw what is available yourself, from ${cad(r.minimum_payout)}. ${bank}`;
}

/**
 * The payout terms people accept when they register, and the rules shown next
 * to their money. The server keeps which version somebody accepted: raise
 * PAYOUT_TERMS_VERSION there when the meaning of a line here changes.
 */
export function PayoutTerms({ rules, boxed = true }: { rules: PayoutRules | null; boxed?: boolean }) {
  if (!rules) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  const items: { title: string; text: string }[] = [
    {
      title: "Who pays you",
      text: "Buyers pay MDTMS by card, and the payment company Stripe sends your part to your bank in Canadian dollars. Stripe has its own terms, which you accept on its page.",
    },
    {
      title: "When money becomes available",
      text: `For goods, ${hoursText(rules.seller_hold_hours)} after the buyer has them. For driving and storage, ${hoursText(rules.service_hold_hours)} after the next person has confirmed that your job is done.`,
    },
    { title: "When it goes to your bank", text: paidOut(rules) },
    {
      title: "Storage",
      text: `You are paid for the hours a package was with you, up to ${hoursText(rules.storage_limit_hours)} for each hand-over.`,
    },
    {
      title: "When something goes wrong",
      text: `Buyers can report a problem until ${rules.report_days} days after the delivery, and their bank can dispute the payment. The money then waits while the System Admin looks at the order and decides. What the buyer gets back because of your part is taken from your share, also when it has been released but is still in your Stripe account.`,
    },
    {
      title: "If you do not agree with a decision",
      text: `Tell ${SUPPORT_EMAIL ? `MDTMS at ${SUPPORT_EMAIL}` : "the System Admin"}. Somebody looks at it again and answers you.`,
    },
    {
      title: "Your details and taxes",
      text: "Keep your details at Stripe up to date. If Stripe misses something, payouts stop until you give it, and MDTMS keeps the money for you. You look after your own taxes.",
    },
  ];
  return (
    <dl
      tabIndex={boxed ? 0 : undefined}
      aria-label="Payout terms"
      className={cn("space-y-3 text-xs leading-relaxed", boxed && "max-h-52 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4")}
    >
      {items.map((item) => (
        <div key={item.title}>
          <dt className="font-semibold">{item.title}</dt>
          <dd className="text-muted-foreground">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}
