"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Check, MessageSquareReply, UserX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { answerChange, getOrderDriverActivity } from "@/lib/inboxApi";
import { money } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import type { DeclineKind, OrderDriverActivity } from "@/types/inbox";

const DECLINE_TEXT: Record<DeclineKind, string> = {
  price: "would not price this order",
  route: "rejected the route",
  timeout: "did not answer in time",
};

const EXTENSION_TEXT: Record<string, { tone: StatusTone; label: string }> = {
  pending: { tone: "waiting", label: "Waiting" },
  accepted: { tone: "success", label: "Covers the gap" },
  declined: { tone: "neutral", label: "Said no" },
  expired: { tone: "danger", label: "No answer" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

/**
 * Seller: what drivers said about this order — changes they ask for (approve
 * or decline), drivers who said no, and requests to cover a gap.
 */
export function DriverAnswersCard({
  orderId,
  refreshSignal,
  onChanged,
}: {
  orderId: number;
  refreshSignal?: number;
  onChanged?: () => void;
}) {
  const [activity, setActivity] = useState<OrderDriverActivity | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setActivity(await getOrderDriverActivity(orderId));
    } catch {
      // The card stays hidden if the activity cannot be read.
    }
  }, [orderId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load, refreshSignal]);

  if (!activity) return null;
  const pending = activity.changes.filter((c) => c.status === "pending");
  const answered = activity.changes.filter((c) => c.status === "approved" || c.status === "declined");
  if (pending.length === 0 && answered.length === 0 && activity.declines.length === 0 && activity.extensions.length === 0) {
    return null;
  }

  const answer = async (changeId: number, approve: boolean) => {
    setBusyId(changeId);
    try {
      const result = await answerChange(changeId, approve);
      showToast(approve ? `Approved: ${result.summary}` : "Declined. The driver keeps the original terms or says no.", "success");
      await load();
      onChanged?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className={pending.length ? "border-amber-500/40" : undefined}>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <MessageSquareReply className="h-4 w-4 text-primary" /> Driver answers
        </CardTitle>
        {pending.length ? (
          <StatusPill tone="waiting" dot>
            {pending.length} to answer
          </StatusPill>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4 p-5 pt-0">
        {pending.map((c) => (
          <div key={c.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {c.driver_name} asks for a change on segment {c.segment_index + 1}
                </p>
                <p className="mt-0.5 text-sm">{c.summary}</p>
                {c.note ? <p className="mt-1 text-xs text-muted-foreground">“{c.note}”</p> : null}
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => void answer(c.id, true)} disabled={busyId !== null}>
                  <Check className="h-3.5 w-3.5" /> Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => void answer(c.id, false)} disabled={busyId !== null}>
                  <X className="h-3.5 w-3.5" /> Decline
                </Button>
              </div>
            </div>
          </div>
        ))}

        {answered.length ? (
          <div className="space-y-1.5">
            {answered.map((c) => (
              <p key={c.id} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <StatusPill tone={c.status === "approved" ? "success" : "neutral"}>
                  {c.status === "approved" ? "Approved" : "Declined"}
                </StatusPill>
                {c.driver_name}: {c.summary}
              </p>
            ))}
          </div>
        ) : null}

        {activity.declines.length ? (
          <div className="space-y-1.5 border-t border-border pt-3">
            {activity.declines.map((d) => (
              <p key={d.driver_id} className="flex items-start gap-2 text-sm">
                <UserX className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <span>
                  <span className="font-medium">{d.driver_name}</span> {DECLINE_TEXT[d.kind]}
                  {d.reason && d.kind !== "timeout" ? <span className="text-muted-foreground">: “{d.reason}”</span> : null}.
                  <span className="text-muted-foreground"> Routes through them are skipped.</span>
                </span>
              </p>
            ))}
          </div>
        ) : null}

        {activity.extensions.length ? (
          <div className="space-y-1.5 border-t border-border pt-3">
            {activity.extensions.map((e) => {
              const status = EXTENSION_TEXT[e.status] ?? EXTENSION_TEXT.pending;
              return (
                <p key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <ArrowLeftRight className="h-4 w-4 text-primary" />
                  Asked {e.driver_name} ({e.zone_name}) to cover the gap
                  <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  {e.status === "accepted" ? (
                    <span className="text-muted-foreground">
                      +{money(e.extra_fee)}, +{e.extra_minutes ?? 0} min
                    </span>
                  ) : null}
                </p>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
