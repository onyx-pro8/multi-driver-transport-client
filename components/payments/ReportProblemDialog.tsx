"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { reportProblem } from "@/lib/paymentApi";
import type { BuyerProblem, OrderPayment } from "@/types/payment";

const PROBLEMS: { value: BuyerProblem; label: string }[] = [
  { value: "not_received", label: "I did not receive it" },
  { value: "missing", label: "Something is missing" },
  { value: "damaged", label: "Damaged or spoiled" },
  { value: "wrong", label: "Not what I ordered" },
  { value: "other", label: "Something else" },
];

/** The buyer says what is wrong with an order paid by card. Money that is not passed on yet then waits. */
export function ReportProblemDialog({
  orderId,
  open,
  onClose,
  onReported,
}: {
  orderId: number;
  open: boolean;
  onClose: () => void;
  onReported: (payment: OrderPayment) => void;
}) {
  const [problem, setProblem] = useState<BuyerProblem | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = problem != null && note.trim().length >= 5;

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!problem) return;
    setBusy(true);
    setError("");
    try {
      onReported(await reportProblem(orderId, problem, note.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your report");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="report-title" busy={busy} className="max-w-lg">
      <form onSubmit={(e) => void send(e)} className="space-y-5 overflow-y-auto p-6">
        <div className="space-y-1">
          <h2 id="report-title" className="text-lg font-semibold">
            Report a problem
          </h2>
          <p className="text-sm text-muted-foreground">
            The System Admin looks into it. Money that has not been passed on yet waits until then.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="What is wrong?">
          {PROBLEMS.map((p) => (
            <ChoiceChip key={p.value} active={problem === p.value} onClick={() => setProblem(p.value)}>
              {p.label}
            </ChoiceChip>
          ))}
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">What happened?</span>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={900}
            rows={4}
            placeholder="For example: half of the apples are soft. I have photos."
          />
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
          <Button type="submit" disabled={!ready || busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
