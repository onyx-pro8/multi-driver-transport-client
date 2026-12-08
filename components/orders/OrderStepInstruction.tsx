"use client";

import { BellRing, CheckCircle2, Clock, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getOrderStepGuidance,
  getStepBrowseGuidance,
  getStepInstructionDetail,
  type OrderInstructionRole,
  type OrderLikeForInstructions,
  type WorkflowStepId,
} from "@/lib/orderStepInstructions";

interface OrderStepInstructionProps {
  order: OrderLikeForInstructions;
  role?: OrderInstructionRole | string;
  /** When set (e.g. after clicking a stepper step), show that step’s details. */
  selectedStepId?: WorkflowStepId | null;
  className?: string;
  /** Show hint about clicking steps (tracking stepper only). */
  showClickHint?: boolean;
  /** A rejected or cancelled order: shown in red with this title. */
  closedTitle?: string;
}

/** Where the order is now and what happens next, as one tinted box with an icon. */
export function OrderStepInstruction({
  order,
  role = "receiver",
  selectedStepId = null,
  className,
  showClickHint = false,
  closedTitle,
}: OrderStepInstructionProps) {
  const live = getOrderStepGuidance(order, role);
  const stepId = selectedStepId ?? live.currentStepId;
  const browsingOtherStep = Boolean(selectedStepId && selectedStepId !== live.currentStepId);
  const shown = browsingOtherStep
    ? getStepBrowseGuidance(stepId, order, role)
    : {
        stepLabel: live.stepLabel,
        currentStatus: live.currentStatus,
        nextStatus: live.nextStatus,
        waitingForYou: live.waitingForYou,
      };
  const closed = Boolean(closedTitle) || stepId === "rejected";
  const Icon = closed ? XCircle : stepId === "delivered" ? CheckCircle2 : Clock;

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 sm:p-5",
        closed ? "border-danger/30 bg-danger/5" : "border-primary/25 bg-primary/5",
        className
      )}
      role="region"
      aria-label="Where this order is now"
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            closed ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">{closedTitle ?? shown.stepLabel}</p>
          <p className="mt-0.5 leading-relaxed text-muted-foreground">{shown.currentStatus}</p>
          <p className="mt-3 border-t border-border/70 pt-3 leading-relaxed">
            <span className="font-medium">Next: </span>
            <span className="text-muted-foreground">{shown.nextStatus}</span>
          </p>
          {browsingOtherStep ? (
            <p className="mt-2 text-xs text-muted-foreground">
              You are looking at the step <span className="font-medium text-foreground">{shown.stepLabel}</span>. The order
              is at {getStepInstructionDetail(live.currentStepId).label}.
            </p>
          ) : showClickHint ? (
            <p className="mt-2 text-xs text-muted-foreground">Press any step above to see what it means.</p>
          ) : null}
          {shown.waitingForYou ? (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 font-semibold text-amber-800 ring-1 ring-inset ring-amber-500/25 dark:text-amber-200">
              <BellRing className="h-4 w-4 shrink-0" />
              {shown.waitingForYou}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
