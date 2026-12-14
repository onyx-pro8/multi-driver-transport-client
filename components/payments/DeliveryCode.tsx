"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { enterDeliveryCode, makeNewDeliveryCode } from "@/lib/paymentApi";
import { showToast } from "@/lib/toast";
import type { OrderPayment } from "@/types/payment";

/** For the buyer of an order paid by card: the code that closes the order once they have the goods. */
export function DeliveryCodeCard({
  orderId,
  code,
  pickup,
  onChanged,
}: {
  orderId: number;
  code: string;
  pickup: boolean;
  onChanged: (payment: OrderPayment) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function renew() {
    setBusy(true);
    try {
      onChanged(await makeNewDeliveryCode(orderId));
      showToast("This is your new code. The old one no longer works.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not make a new code", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-primary/40">
      <CardContent className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4 text-primary" /> Your delivery code
        </p>
        <p className="rounded-xl bg-primary/5 py-3 pl-[0.3em] text-center text-3xl font-bold tracking-[0.3em] tabular-nums">{code}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Give it to the {pickup ? "seller" : "driver"} when you have the goods in your hands, not before. It shows that
          you received them and closes the order.
        </p>
        <button
          type="button"
          onClick={() => void renew()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline disabled:opacity-50"
        >
          <RefreshCw className={busy ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} /> Make a new code
        </button>
      </CardContent>
    </Card>
  );
}

/** For whoever hands the goods to the buyer: the last driver, or the seller of a pick-up order. */
export function DeliveryCodeEntry({ orderId, onDelivered }: { orderId: number; onDelivered: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await enterDeliveryCode(orderId, code);
      showToast("The code is right. The order is closed.", "success");
      onDelivered();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check the code");
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-2">
      <label className="block space-y-1.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <KeyRound className="h-4 w-4 text-primary" /> The buyer&apos;s delivery code
        </span>
        <span className="block text-xs text-muted-foreground">
          When the buyer has the goods, ask for the 6 digits on their order page. The code closes the order.
        </span>
        <Input
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className="h-11 max-w-[220px] text-center text-lg font-semibold tracking-[0.3em] placeholder:font-normal placeholder:text-muted-foreground/50"
        />
      </label>
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy || code.length !== 6}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Delivered
      </Button>
    </form>
  );
}
