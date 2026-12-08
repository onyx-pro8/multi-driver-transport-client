"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, MessageSquareReply, Percent, Warehouse } from "lucide-react";
import { AuditList } from "@/components/admin/adminUi";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { PricingSettingsCard } from "@/components/dashboard/PricingSettingsCard";
import { RegionalPricingCard } from "@/components/dashboard/RegionalPricingCard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAdminLog } from "@/lib/adminApi";
import { getMdtmsSettings, updateMdtmsSettings } from "@/lib/mdtmsApi";
import { TEMPERATURES, TEMPERATURE_LABELS, TIME_SLOT_LABELS } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import type { AuditEntry } from "@/types/admin";
import type { ClockSlot, MdtmsSettings, MdtmsSettingsPatch, Temperature } from "@/types/mdtms";

const CLOCK_SLOTS: ClockSlot[] = ["morning", "noon", "evening"];

export default function AdminSettingsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="System settings" subtitle="Slots, replies, rates and fees">
        <SystemSettings />
      </DashboardShell>
    </RoleGuard>
  );
}

function minutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

function SectionTitle({ icon: Icon, title, hint }: { icon: typeof Clock; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <CardTitle>{title}</CardTitle>
        <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

function SystemSettings() {
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const [log, setLog] = useState<AuditEntry[] | null>(null);

  const loadLog = useCallback(async () => {
    try {
      setLog(await getAdminLog("settings", 15));
    } catch {
      setLog([]);
    }
  }, []);

  useEffect(() => {
    getMdtmsSettings()
      .then(setSettings)
      .catch((err) => showToast(err instanceof Error ? err.message : "Could not load settings", "error"));
    void loadLog();
  }, [loadLog]);

  async function save(patch: MdtmsSettingsPatch, done: string): Promise<boolean> {
    try {
      setSettings(await updateMdtmsSettings(patch));
      showToast(done, "success");
      void loadLog();
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save", "error");
      return false;
    }
  }

  return (
    <div className="space-y-6 px-4 pb-10 sm:px-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          {settings ? (
            <>
              <SlotHoursCard settings={settings} onSave={save} />
              <RepliesCard settings={settings} onSave={save} />
              <StorageRatesCard settings={settings} onSave={save} />
            </>
          ) : (
            <div className="h-96 animate-pulse rounded-2xl bg-muted" />
          )}
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <SectionTitle icon={Percent} title="Booking fee and travel speed" hint="The platform's share of each priced segment, and the default land speed." />
            </CardHeader>
            <CardContent>
              <PricingSettingsCard onSaved={loadLog} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent changes</CardTitle>
            </CardHeader>
            <CardContent>
              <AuditList entries={log} empty="No settings have been changed yet." />
            </CardContent>
          </Card>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Regional pricing defaults</CardTitle>
        </CardHeader>
        <CardContent>
          <RegionalPricingCard />
        </CardContent>
      </Card>
    </div>
  );
}

type SaveFn = (patch: MdtmsSettingsPatch, done: string) => Promise<boolean>;

function SlotHoursCard({ settings, onSave }: { settings: MdtmsSettings; onSave: SaveFn }) {
  const [draft, setDraft] = useState(settings.slot_hours);
  const [saving, setSaving] = useState(false);
  const changed = JSON.stringify(draft) !== JSON.stringify(settings.slot_hours);
  const invalid = CLOCK_SLOTS.find((slot) => !draft[slot].start || !draft[slot].end || minutes(draft[slot].start) >= minutes(draft[slot].end));

  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={Clock} title="Time slots" hint="The hours behind Morning, Noon and Evening for buyers, drivers and storage. Anytime means any hour." />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {CLOCK_SLOTS.map((slot) => (
            <div key={slot} className="grid grid-cols-[6rem_1fr_auto_1fr] items-center gap-3">
              <span className="text-sm font-medium">{TIME_SLOT_LABELS[slot]}</span>
              <Input
                type="time"
                value={draft[slot].start}
                onChange={(e) => setDraft((d) => ({ ...d, [slot]: { ...d[slot], start: e.target.value } }))}
                aria-label={`${TIME_SLOT_LABELS[slot]} starts`}
              />
              <span className="text-sm text-muted-foreground">to</span>
              <Input
                type="time"
                value={draft[slot].end}
                onChange={(e) => setDraft((d) => ({ ...d, [slot]: { ...d[slot], end: e.target.value } }))}
                aria-label={`${TIME_SLOT_LABELS[slot]} ends`}
              />
            </div>
          ))}
        </div>
        {invalid ? <p className="text-xs text-danger">{TIME_SLOT_LABELS[invalid]} has to end after it starts.</p> : null}
        <div className="flex gap-2">
          <Button
            onClick={async () => {
              setSaving(true);
              await onSave({ slot_hours: draft }, "Time slots saved");
              setSaving(false);
            }}
            disabled={!changed || Boolean(invalid) || saving}
          >
            {saving ? "Saving…" : "Save time slots"}
          </Button>
          {changed ? (
            <Button variant="ghost" onClick={() => setDraft(settings.slot_hours)} disabled={saving}>
              Undo
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function RepliesCard({ settings, onSave }: { settings: MdtmsSettings; onSave: SaveFn }) {
  const [timeout, setTimeoutValue] = useState(String(settings.response_timeout_minutes));
  const [notice, setNotice] = useState(String(settings.transfer_notice_minutes));
  const [saving, setSaving] = useState(false);
  const t = Number(timeout);
  const n = Number(notice);
  const valid = Number.isInteger(t) && t >= 1 && t <= 10080 && Number.isInteger(n) && n >= 1 && n <= 1440;
  const changed = t !== settings.response_timeout_minutes || n !== settings.transfer_notice_minutes;

  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={MessageSquareReply} title="Driver replies" hint="How long drivers have to answer, and when they hear about a hand-over." />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Reply time limit</span>
            <div className="relative">
              <Input type="number" min={1} max={10080} value={timeout} onChange={(e) => setTimeoutValue(e.target.value)} className="pr-16" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">minutes</span>
            </div>
            <span className="block text-xs text-muted-foreground">With no answer by then, the route goes to other drivers.</span>
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Transfer notice</span>
            <div className="relative">
              <Input type="number" min={1} max={1440} value={notice} onChange={(e) => setNotice(e.target.value)} className="pr-16" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">minutes</span>
            </div>
            <span className="block text-xs text-muted-foreground">How long before a hand-over the next driver is reminded.</span>
          </label>
        </div>
        {!valid ? <p className="text-xs text-danger">Use whole minutes: up to 7 days for replies and 24 hours for the notice.</p> : null}
        <Button
          onClick={async () => {
            setSaving(true);
            await onSave({ response_timeout_minutes: t, transfer_notice_minutes: n }, "Reply settings saved");
            setSaving(false);
          }}
          disabled={!changed || !valid || saving}
        >
          {saving ? "Saving…" : "Save reply settings"}
        </Button>
      </CardContent>
    </Card>
  );
}

function StorageRatesCard({ settings, onSave }: { settings: MdtmsSettings; onSave: SaveFn }) {
  const [draft, setDraft] = useState<Record<Temperature, string>>({
    normal: String(settings.storage_base_rates.normal),
    chilled: String(settings.storage_base_rates.chilled),
    frozen: String(settings.storage_base_rates.frozen),
  });
  const [saving, setSaving] = useState(false);
  const values = TEMPERATURES.map((temp) => Number(draft[temp]));
  const valid = values.every((v) => Number.isFinite(v) && v >= 0 && v <= 10000);
  const changed = TEMPERATURES.some((temp, i) => values[i] !== settings.storage_base_rates[temp]);

  return (
    <Card>
      <CardHeader>
        <SectionTitle
          icon={Warehouse}
          title="System storage rates"
          hint="The base cost per hour at a Pit-Stop. It is charged for boxes where the admin turned on Use system rate."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {TEMPERATURES.map((temp) => (
            <label key={temp} className="space-y-1.5">
              <span className="text-sm font-medium">{TEMPERATURE_LABELS[temp]}</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <Input
                  type="number"
                  min={0}
                  step={0.05}
                  value={draft[temp]}
                  onChange={(e) => setDraft((d) => ({ ...d, [temp]: e.target.value }))}
                  className="pl-7 pr-10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">/h</span>
              </div>
            </label>
          ))}
        </div>
        {!valid ? <p className="text-xs text-danger">Rates are amounts from $0 up.</p> : null}
        <Button
          onClick={async () => {
            setSaving(true);
            await onSave(
              { storage_base_rates: { normal: values[0], chilled: values[1], frozen: values[2] } },
              "System storage rates saved",
            );
            setSaving(false);
          }}
          disabled={!changed || !valid || saving}
        >
          {saving ? "Saving…" : "Save storage rates"}
        </Button>
      </CardContent>
    </Card>
  );
}
