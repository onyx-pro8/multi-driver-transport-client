"use client";

import { Snowflake, Thermometer, ThermometerSnowflake } from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { STORAGE_STATUS_LABELS, TEMPERATURE_LABELS } from "@/lib/mdtmsLabels";
import { cn } from "@/lib/utils";
import type { StorageStatus, Temperature } from "@/types/mdtms";

const STATUS_TONE: Record<StorageStatus, StatusTone> = {
  draft: "neutral",
  pending: "waiting",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
};

export function StorageStatusPill({ status }: { status: StorageStatus }) {
  return (
    <StatusPill tone={STATUS_TONE[status]} dot>
      {STORAGE_STATUS_LABELS[status]}
    </StatusPill>
  );
}

const TEMPERATURE_STYLE: Record<Temperature, string> = {
  normal: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  chilled: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  frozen: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

const TEMPERATURE_ICON = {
  normal: Thermometer,
  chilled: ThermometerSnowflake,
  frozen: Snowflake,
} as const;

export function TemperatureBadge({
  temperature,
  label,
  className,
}: {
  temperature: Temperature;
  label?: string;
  className?: string;
}) {
  const Icon = TEMPERATURE_ICON[temperature];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        TEMPERATURE_STYLE[temperature],
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {label ?? TEMPERATURE_LABELS[temperature]}
    </span>
  );
}

/** Pill-style toggle used for filters, slots and temperature choices. */
export function ChoiceChip({
  active,
  onClick,
  children,
  disabled,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-50",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-sm"
          : "border-border bg-card text-foreground hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}
