"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CircleDollarSign,
  Copy,
  CreditCard,
  Landmark,
  Plug,
  RefreshCw,
  UserCheck,
  XCircle,
} from "lucide-react";
import { AuditList, SectionTitle } from "@/components/admin/adminUi";
import { TestModeNote, hoursText, longDay } from "@/components/payments/paymentUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/StatusPill";
import { Switch } from "@/components/ui/switch";
import { getAdminLog } from "@/lib/adminApi";
import { API_BASE } from "@/lib/http";
import { cad } from "@/lib/mdtmsLabels";
import {
  checkStripeConnection,
  getCurrencyOverview,
  getPaymentSettings,
  switchToCanadianDollars,
  updatePaymentSettings,
} from "@/lib/paymentAdminApi";
import { showToast } from "@/lib/toast";
import { cn, formatDate } from "@/lib/utils";
import type { AuditEntry } from "@/types/admin";
import type { CurrencyOverview, PaymentSettings, PaymentSettingsPatch, StripeConnection } from "@/types/paymentAdmin";
import type { Weekday } from "@/types/payouts";

const DAY_MS = 86_400_000;
const WEEKDAYS: Weekday[] = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const failure = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * What Stripe takes from a Canadian account, read from its price list in
 * December 2026. Only for the examples on this page: the money record uses the
 * fee Stripe really took.
 */
const CARD_FEE = { percent: 2.9, fixed: 0.3 };
const PAYOUT_COST = "CA$2 a month for each person who is paid, plus 0.25% and CA$0.25 for each payout";

/** The rules for card payments and payouts. Everything is off until it is turned on here. */
export function PaymentsSetup() {
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [connection, setConnection] = useState<StripeConnection | null>(null);
  const [checking, setChecking] = useState(false);
  const [currency, setCurrency] = useState<CurrencyOverview | null>(null);
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState("");

  const loadLog = useCallback(async () => {
    const entries = await getAdminLog("settings", 100).catch(() => []);
    setLog(entries.filter((entry) => entry.action.startsWith("payments.")).slice(0, 15));
  }, []);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      setConnection(await checkStripeConnection());
    } catch (err) {
      showToast(failure(err, "Could not check the connection"), "error");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    getPaymentSettings()
      .then(setSettings)
      .catch((err) => setError(failure(err, "Could not load the payment settings")));
    getCurrencyOverview()
      .then(setCurrency)
      .catch(() => undefined);
    void check();
    void loadLog();
  }, [check, loadLog]);

  async function save(patch: PaymentSettingsPatch, done: string): Promise<void> {
    try {
      setSettings(await updatePaymentSettings(patch));
      showToast(done, "success");
      void loadLog();
    } catch (err) {
      showToast(failure(err, "Could not save"), "error");
    }
  }

  if (!settings) {
    return error ? <p className="text-sm text-danger">{error}</p> : <div className="h-96 animate-pulse rounded-2xl bg-muted" />;
  }
  const allOff = !settings.payouts_required && !settings.card_payments;
  const canTurnOn = connection?.ready ?? false;
  return (
    <div className="space-y-6">
      {allOff ? (
        <p className="text-sm text-muted-foreground">
          Go from top to bottom. Nothing changes for anybody until you turn on payout registration or card payments.
        </p>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <ConnectionCard connection={connection} checking={checking} onCheck={() => void check()} />
          <CurrencyCard
            currency={currency}
            onSwitched={(next) => {
              setCurrency(next);
              void loadLog();
            }}
          />
          <RegistrationCard settings={settings} canTurnOn={canTurnOn} onSave={save} />
          <CardPaymentsCard settings={settings} canTurnOn={canTurnOn} onSave={save} />
          <ReleaseCard settings={settings} onSave={save} />
          <PayoutsCard settings={settings} onSave={save} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Recent changes</CardTitle>
          </CardHeader>
          <CardContent>
            <AuditList entries={log} empty="No payment settings have been changed yet." />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small parts
// ---------------------------------------------------------------------------

type SaveFn = (patch: PaymentSettingsPatch, done: string) => Promise<void>;

function SwitchRow({
  title,
  children,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{children}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-label={title}
        // Darker than usual while it is off, so that it can be seen when it is locked too.
        className={cn(!checked && "bg-muted-foreground/50")}
      />
    </div>
  );
}

function NumberField({
  label,
  hint,
  value,
  onChange,
  before,
  after,
  min = 0,
  max,
  step = 1,
}: {
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  before?: string;
  after?: string;
  min?: number;
  max: number;
  step?: number;
}) {
  const unit = "pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm text-muted-foreground";
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="relative">
        {before ? <span className={cn(unit, "left-3")}>{before}</span> : null}
        <Input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(before && "pl-12", after && "pr-16")}
        />
        {after ? <span className={cn(unit, "right-3")}>{after}</span> : null}
      </div>
      {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function SaveRow({ label, ready, changed, onSave, onUndo }: { label: string; ready: boolean; changed: boolean; onSave: () => Promise<void>; onUndo: () => void }) {
  const [saving, setSaving] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onClick={async () => {
          setSaving(true);
          await onSave();
          setSaving(false);
        }}
        disabled={!changed || !ready || saving}
      >
        {saving ? "Saving…" : label}
      </Button>
      {changed ? (
        <Button variant="ghost" onClick={onUndo} disabled={saving}>
          Undo
        </Button>
      ) : null}
    </div>
  );
}

const Hint = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">{children}</p>
);

/** A typed number, or null when it is empty or not allowed. */
function typed(value: string, min: number, max: number, whole = true): number | null {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= min && n <= max && (!whole || Number.isInteger(n)) ? n : null;
}

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------

function ConnectionCard({ connection, checking, onCheck }: { connection: StripeConnection | null; checking: boolean; onCheck: () => void }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <SectionTitle icon={Plug} title="Stripe" hint="The payment company that takes the cards, checks who people are and sends money to their banks." />
        {connection ? (
          <StatusPill tone={connection.ready ? "success" : "danger"} dot>
            {connection.ready ? "Connected" : connection.mode ? "Needs attention" : "Not connected"}
          </StatusPill>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {connection ? (
          <>
            <TestModeNote mode={connection.mode}>Buyers can only pay with Stripe&apos;s test cards.</TestModeNote>
            {connection.problems.length + connection.warnings.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {connection.problems.map((text) => (
                  <li key={text} className="flex items-start gap-2">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-label="Has to be fixed" />
                    <span className="min-w-0 break-words">{text}.</span>
                  </li>
                ))}
                {connection.warnings.map((text) => (
                  <li key={text} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Should be changed" />
                    <span className="min-w-0 break-words">{text}.</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <WebhookHelp events={connection.webhook_events} />
          </>
        ) : (
          <div className={cn("h-24 rounded-xl bg-muted", checking && "animate-pulse")} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={onCheck} disabled={checking}>
            <RefreshCw className={cn("h-4 w-4", checking && "animate-spin")} /> {checking ? "Asking Stripe…" : "Check again"}
          </Button>
          {connection?.last_event_at ? (
            <p className="text-xs text-muted-foreground">Last message from Stripe: {formatDate(connection.last_event_at)}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

/** What to fill in on Stripe's website, so that it tells MDTMS what happens there. */
function WebhookHelp({ events }: { events: StripeConnection["webhook_events"] }) {
  const address = `${API_BASE}/api/stripe/webhook`;
  const endpoints = [
    { title: "Events from “Your account”", setting: "STRIPE_WEBHOOK_SECRET", names: events.account },
    { title: "Events from “Connected accounts”", setting: "STRIPE_CONNECT_WEBHOOK_SECRET", names: events.connect },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      showToast("Address copied", "success");
    } catch {
      showToast("Select the address and copy it", "info");
    }
  }

  return (
    <details className="group rounded-xl border border-border">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">What to fill in under Webhooks on Stripe</summary>
      <div className="space-y-4 border-t border-border p-4 text-sm">
        <p className="text-muted-foreground">
          Stripe tells MDTMS when somebody pays, registers or is paid out. On Stripe&apos;s Webhooks page, create two event destinations of the
          type “Webhook endpoint”, both with this address. Each one gives you a secret for the server&apos;s .env. Both payload formats work; in the
          Thin one, the names of the events start with “v1.”.
        </p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all rounded-lg bg-muted px-3 py-2 font-mono text-xs">{address}</code>
          <Button size="sm" variant="outline" onClick={() => void copy()} aria-label="Copy the address">
            <Copy className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {endpoints.map((endpoint) => (
            <div key={endpoint.setting} className="min-w-0 space-y-2">
              <p className="font-medium">{endpoint.title}</p>
              <p className="text-xs text-muted-foreground">
                Its secret goes in <code className="break-all font-mono">{endpoint.setting}</code>. Choose these events:
              </p>
              <ul className="space-y-0.5 break-all font-mono text-[11px] text-muted-foreground">
                {endpoint.names.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Prices in Canadian dollars
// ---------------------------------------------------------------------------

function CurrencyCard({ currency, onSwitched }: { currency: CurrencyOverview | null; onSwitched: (next: CurrencyOverview) => void }) {
  const [busy, setBusy] = useState(false);
  if (!currency) return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  const { listings, zones } = currency.to_switch;
  const left = listings + zones > 0;
  const done = currency.default_currency === "CAD" && !left;
  const other = currency.in_use.filter((c) => c.currency !== "CAD" && c.currency !== "USD" && c.listings > 0);

  async function switchAll() {
    const what = left ? `${plural(listings, "listing")} and ${plural(zones, "driver zone")} change from US dollars to Canadian dollars.` : "New prices start in Canadian dollars.";
    if (!window.confirm(`${what} The numbers stay the same: $10.00 becomes CA$10.00. Orders that are already placed keep their currency.\n\nGo on?`)) return;
    setBusy(true);
    try {
      onSwitched(await switchToCanadianDollars());
      showToast("Prices are in Canadian dollars now", "success");
    } catch (err) {
      showToast(failure(err, "Could not switch the prices"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <SectionTitle icon={CircleDollarSign} title="Canadian dollars" hint="Cards are charged in Canadian dollars only. A price in another currency cannot be paid by card." />
        {done ? (
          <StatusPill tone="success" dot>
            Done
          </StatusPill>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {currency.in_use.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {currency.in_use.map((c) => (
              <li key={c.currency}>
                <span className="inline-block w-12 font-medium">{c.currency}</span>
                <span className="text-muted-foreground">
                  {plural(c.listings, "listing")}, {plural(c.zones, "driver zone")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">There are no listings or driver zones yet.</p>
        )}
        {other.length > 0 ? (
          <Hint>Sellers with prices in {other.map((c) => c.currency).join(" or ")} have to change them themselves before buyers can pay by card.</Hint>
        ) : null}
        {done ? (
          <p className="text-sm text-muted-foreground">New listings and driver zones start in Canadian dollars.</p>
        ) : (
          <div className="space-y-2">
            <Button onClick={() => void switchAll()} disabled={busy}>
              {busy ? "Switching…" : "Switch prices to Canadian dollars"}
            </Button>
            <p className="text-xs text-muted-foreground">The numbers stay the same. Tell your sellers and drivers before you do this.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Registration for payouts
// ---------------------------------------------------------------------------

function RegistrationCard({ settings, canTurnOn, onSave }: { settings: PaymentSettings; canTurnOn: boolean; onSave: SaveFn }) {
  const [required, setRequired] = useState(settings.payouts_required);
  const [days, setDays] = useState(String(settings.grace_days));
  const n = typed(days, 0, 90);
  const changed = required !== settings.payouts_required || n !== settings.grace_days;
  const turningOn = required && !settings.payouts_required;
  const since = settings.payouts_required_since;
  const end = since ? new Date(new Date(since).getTime() + settings.grace_days * DAY_MS) : null;

  return (
    <Card>
      <CardHeader>
        <SectionTitle
          icon={UserCheck}
          title="Registration for payouts"
          hint="Sellers, drivers and Pit-Stop providers give their ID and bank account to Stripe once, on its own pages. MDTMS never sees them."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <SwitchRow title="Registration is required" checked={required} onChange={setRequired} disabled={!required && !canTurnOn}>
          Until they have registered, drivers are not offered deliveries, Pit-Stop storage is not offered, and sellers only sell for pick-up and cash.
          Jobs that were already accepted can be finished.
        </SwitchRow>
        {!required && !canTurnOn ? <p className="text-xs text-muted-foreground">Stripe has to be connected first.</p> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Time to register"
            hint="For people who already had an account. New people register before their first job."
            value={days}
            onChange={setDays}
            after="days"
            max={90}
          />
        </div>
        {n === null ? <p className="text-xs text-danger">Use a whole number from 0 to 90.</p> : null}
        {turningOn ? (
          <Hint>
            When you save, everybody who is not registered gets a message{n ? `, and another one 3 days before the ${plural(n, "day")} are over` : ""}.
          </Hint>
        ) : null}
        {since && end && !changed ? (
          <p className="text-xs text-muted-foreground">
            On since {longDay(since)}.{" "}
            {end > new Date() ? `People from before have until ${longDay(end.toISOString())}.` : `The time to register ended on ${longDay(end.toISOString())}.`}
          </p>
        ) : null}
        <SaveRow
          label="Save registration"
          changed={changed}
          ready={n !== null}
          onSave={() => onSave({ payouts_required: required, grace_days: n! }, "Registration rule saved")}
          onUndo={() => {
            setRequired(settings.payouts_required);
            setDays(String(settings.grace_days));
          }}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Card payments and the platform's fee
// ---------------------------------------------------------------------------

const EXAMPLES = [20, 50, 100, 250];
const round = (amount: number) => Math.round(amount * 100) / 100;

/** What happens to the money of an order of this size, with Stripe's usual card fee. */
function example(order: number, fixed: number, percent: number) {
  const fee = round(fixed) + round((order * percent) / 100);
  const pays = round(order + fee);
  const stripe = round((pays * CARD_FEE.percent) / 100 + CARD_FEE.fixed);
  return { order, pays, stripe, keeps: round(fee - stripe) };
}

const feeText = (value: number | null) => (value == null ? "" : String(value));

function CardPaymentsCard({ settings, canTurnOn, onSave }: { settings: PaymentSettings; canTurnOn: boolean; onSave: SaveFn }) {
  const [on, setOn] = useState(settings.card_payments);
  const [fixed, setFixed] = useState(feeText(settings.platform_fee_fixed));
  const [percent, setPercent] = useState(feeText(settings.platform_fee_percent));
  const amount = fixed.trim() === "" ? null : typed(fixed, 0, 1000, false);
  const share = percent.trim() === "" ? null : typed(percent, 0, 50, false);
  const allowed = (fixed.trim() === "" || amount !== null) && (percent.trim() === "" || share !== null);
  const isSet = (amount ?? 0) > 0 || (share ?? 0) > 0;
  const changed = on !== settings.card_payments || amount !== settings.platform_fee_fixed || share !== settings.platform_fee_percent;
  const rows = EXAMPLES.map((order) => example(order, amount ?? 0, share ?? 0));

  return (
    <Card>
      <CardHeader>
        <SectionTitle
          icon={CreditCard}
          title="Card payments"
          hint="Buyers pay for the goods, the drivers and the storage in one go. MDTMS then passes each person their part."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <SwitchRow title="Buyers can pay by card" checked={on} onChange={setOn} disabled={!on && !canTurnOn}>
          For items of sellers who are registered. A buyer pays once every driver has confirmed, and a pick-up as soon as the seller accepts.
        </SwitchRow>
        {!on && !canTurnOn ? <p className="text-xs text-muted-foreground">Stripe has to be connected first.</p> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="MDTMS fee: amount per order" value={fixed} onChange={setFixed} before="CA$" max={1000} step={0.05} />
          <NumberField label="MDTMS fee: part of the order" value={percent} onChange={setPercent} after="%" max={50} step={0.1} />
        </div>
        <p className="text-xs text-muted-foreground">
          The buyer pays the fee on top of the order, as its own line on the bill. It has to cover what Stripe takes.
        </p>
        {!allowed ? <p className="text-xs text-danger">The amount goes up to CA$1,000 and the part of the order up to 50%.</p> : null}
        {on && allowed && !isSet ? <p className="text-xs text-danger">Set a fee before buyers can pay by card.</p> : null}
        {allowed && isSet ? (
          <div className="space-y-2">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-right text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">For an order of</th>
                    <th className="px-3 py-2 font-medium">Buyer pays</th>
                    <th className="px-3 py-2 font-medium">Stripe takes</th>
                    <th className="px-3 py-2 font-medium">MDTMS keeps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-right tabular-nums">
                  {rows.map((row) => (
                    <tr key={row.order}>
                      <td className="px-3 py-2 text-left">{cad(row.order)}</td>
                      <td className="px-3 py-2">{cad(row.pays)}</td>
                      <td className="px-3 py-2">{cad(row.stripe)}</td>
                      <td className={cn("px-3 py-2 font-semibold", row.keeps < 0 && "text-danger")}>{cad(row.keeps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.some((row) => row.keeps < 0) ? <p className="text-xs text-danger">With this fee MDTMS loses money on some orders.</p> : null}
            <p className="text-xs text-muted-foreground">
              Counted with Stripe&apos;s price for Canadian cards, {CARD_FEE.percent}% and {cad(CARD_FEE.fixed)} (December 2026). Paying people costs
              extra: {PAYOUT_COST}.
            </p>
          </div>
        ) : null}
        <SaveRow
          label="Save card payments"
          changed={changed}
          ready={allowed && (!on || isSet)}
          onSave={() => onSave({ card_payments: on, platform_fee_fixed: amount, platform_fee_percent: share }, "Card payments saved")}
          onUndo={() => {
            setOn(settings.card_payments);
            setFixed(feeText(settings.platform_fee_fixed));
            setPercent(feeText(settings.platform_fee_percent));
          }}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// When money is released
// ---------------------------------------------------------------------------

/** "= 3 days", under a number of hours. */
const inDays = (hours: number | null) => (hours !== null && hours >= 48 && hours % 24 === 0 ? ` That is ${hoursText(hours)}.` : "");

function ReleaseCard({ settings, onSave }: { settings: PaymentSettings; onSave: SaveFn }) {
  const [seller, setSeller] = useState(String(settings.seller_hold_hours));
  const [service, setService] = useState(String(settings.service_hold_hours));
  const [storage, setStorage] = useState(String(settings.storage_limit_hours));
  const [a, b, c] = [typed(seller, 0, 720), typed(service, 0, 720), typed(storage, 1, 168)];
  const changed = a !== settings.seller_hold_hours || b !== settings.service_hold_hours || c !== settings.storage_limit_hours;
  const ready = a !== null && b !== null && c !== null;

  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={CalendarClock} title="When people get their part" hint="Until then the money can still be stopped when a buyer reports a problem." />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField label="Sellers" hint={`After the buyer has the goods.${inDays(a)}`} value={seller} onChange={setSeller} after="hours" max={720} />
          <NumberField label="Drivers and Pit-Stops" hint={`After their part of the job is done.${inDays(b)}`} value={service} onChange={setService} after="hours" max={720} />
          <NumberField
            label="Storage paid for, at most"
            hint={`At each hand-over. The buyer gets back what was not used.${inDays(c)}`}
            value={storage}
            onChange={setStorage}
            after="hours"
            min={1}
            max={168}
          />
        </div>
        {!ready ? <p className="text-xs text-danger">Use whole hours: up to 720 (30 days), and 1 to 168 (a week) for storage.</p> : null}
        <p className="text-xs text-muted-foreground">Changes count for orders that get that far after you save.</p>
        <SaveRow
          label="Save times"
          changed={changed}
          ready={ready}
          onSave={() => onSave({ seller_hold_hours: a!, service_hold_hours: b!, storage_limit_hours: c! }, "Times saved")}
          onUndo={() => {
            setSeller(String(settings.seller_hold_hours));
            setService(String(settings.service_hold_hours));
            setStorage(String(settings.storage_limit_hours));
          }}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Payouts to the banks
// ---------------------------------------------------------------------------

function PayoutsCard({ settings, onSave }: { settings: PaymentSettings; onSave: SaveFn }) {
  const [weekly, setWeekly] = useState(settings.weekly_payouts);
  const [day, setDay] = useState<Weekday>(settings.payout_weekday);
  const [smallest, setSmallest] = useState(String(settings.minimum_payout));
  const amount = typed(smallest, 1, 1000, false);
  const changed = weekly !== settings.weekly_payouts || day !== settings.payout_weekday || amount !== settings.minimum_payout;
  const hour = new Date(2000, 0, 1, settings.payout_hour).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={Landmark} title="Payouts to their banks" hint="People can always withdraw what is available themselves, from the smallest amount." />
      </CardHeader>
      <CardContent className="space-y-4">
        <SwitchRow title="Send it every week" checked={weekly} onChange={setWeekly}>
          What is available goes to each person&apos;s bank by itself. When this is off, only money that has waited for 60 days is still sent.
        </SwitchRow>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Payout day</span>
            <Select value={day} onChange={(e) => setDay(e.target.value as Weekday)} disabled={!weekly}>
              {WEEKDAYS.map((name) => (
                <option key={name} value={name}>
                  {capitalized(name)}
                </option>
              ))}
            </Select>
          </label>
          <NumberField label="Smallest payout" value={smallest} onChange={setSmallest} before="CA$" min={1} max={1000} step={0.5} />
        </div>
        {amount === null ? <p className="text-xs text-danger">Use an amount from CA$1 to CA$1,000.</p> : null}
        {weekly && settings.next_payout_on && !changed ? (
          <p className="text-xs text-muted-foreground">
            Next: {longDay(settings.next_payout_on, true)} at {hour}, Toronto time.
          </p>
        ) : null}
        <SaveRow
          label="Save payouts"
          changed={changed}
          ready={amount !== null}
          onSave={() => onSave({ weekly_payouts: weekly, payout_weekday: day, minimum_payout: amount! }, "Payouts saved")}
          onUndo={() => {
            setWeekly(settings.weekly_payouts);
            setDay(settings.payout_weekday);
            setSmallest(String(settings.minimum_payout));
          }}
        />
      </CardContent>
    </Card>
  );
}
