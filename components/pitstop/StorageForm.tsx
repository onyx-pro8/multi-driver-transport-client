"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, Info, Send, Trash2 } from "lucide-react";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import {
  createStorage,
  getMdtmsSettings,
  removeStorage,
  submitStorage,
  updateStorage,
} from "@/lib/mdtmsApi";
import {
  STORAGE_FIELD_LABELS,
  TEMPERATURES,
  TEMPERATURE_LABELS,
  TIME_SLOTS,
  money,
  slotLabel,
} from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import type {
  MdtmsSettings,
  PitStopStorage,
  StorageInput,
  Temperature,
  TimeSlot,
} from "@/types/mdtms";
import { ChoiceChip, StorageStatusPill } from "./pitstopUi";

const PinPickerMap = dynamic(
  () => import("@/components/map/PinPickerMap").then((m) => m.PinPickerMap),
  { ssr: false, loading: () => <div className="h-[320px] rounded-2xl bg-muted animate-pulse" /> },
);

interface FormState {
  name: string;
  company_name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  length_in: string;
  width_in: string;
  depth_in: string;
  max_weight_lbs: string;
  quantity: string;
  temperature: Temperature;
  available_from: string;
  available_until: string;
  time_slots: TimeSlot[];
  user_rate_per_hour: string;
}

function text(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

function fromStorage(storage: PitStopStorage | null, companyName: string): FormState {
  return {
    name: storage?.name ?? "",
    company_name: storage?.company_name ?? companyName,
    address: storage?.address ?? "",
    lat: storage?.lat ?? null,
    lng: storage?.lng ?? null,
    length_in: text(storage?.length_in),
    width_in: text(storage?.width_in),
    depth_in: text(storage?.depth_in),
    max_weight_lbs: text(storage?.max_weight_lbs),
    quantity: storage ? String(storage.quantity) : "1",
    temperature: storage?.temperature ?? "normal",
    available_from: storage?.available_from ?? new Date().toISOString().slice(0, 10),
    available_until: storage?.available_until ?? "",
    time_slots: storage?.time_slots ?? ["anytime"],
    user_rate_per_hour: text(storage?.user_rate_per_hour),
  };
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toInput(form: FormState): StorageInput {
  const rate = form.user_rate_per_hour.trim() === "" ? null : Number(form.user_rate_per_hour);
  return {
    name: form.name,
    company_name: form.company_name,
    address: form.address,
    lat: form.lat,
    lng: form.lng,
    length_in: numberOrNull(form.length_in),
    width_in: numberOrNull(form.width_in),
    depth_in: numberOrNull(form.depth_in),
    max_weight_lbs: numberOrNull(form.max_weight_lbs),
    quantity: Math.max(0, Math.round(Number(form.quantity) || 0)),
    temperature: form.temperature,
    available_from: form.available_from || null,
    available_until: form.available_until || null,
    time_slots: form.time_slots,
    user_rate_per_hour: rate != null && Number.isFinite(rate) && rate >= 0 ? rate : null,
  };
}

/** Same rules as the server, so the checklist updates while typing. */
function missingFields(form: FormState): string[] {
  const input = toInput(form);
  const missing: string[] = [];
  if (!form.name.trim()) missing.push("name");
  if (!form.company_name.trim()) missing.push("company_name");
  if (!form.address.trim() || form.lat == null || form.lng == null) missing.push("location");
  if (!(input.length_in && input.width_in && input.depth_in)) missing.push("dimensions");
  if (!input.max_weight_lbs) missing.push("max_weight_lbs");
  if (!((input.quantity ?? 0) >= 1)) missing.push("quantity");
  if (!form.available_from) missing.push("available_from");
  if (form.time_slots.length === 0) missing.push("time_slots");
  if (input.user_rate_per_hour == null) missing.push("user_rate_per_hour");
  return missing;
}

export function StorageForm({
  storage,
  onSaved,
}: {
  storage: PitStopStorage | null;
  onSaved?: (storage: PitStopStorage) => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState<FormState>(() =>
    fromStorage(storage, user?.company_name || user?.full_name || ""),
  );
  const [settings, setSettings] = useState<MdtmsSettings | null>(null);
  const [busy, setBusy] = useState<"save" | "submit" | "delete" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMdtmsSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  const missing = useMemo(() => missingFields(form), [form]);
  const locked = storage?.status === "suspended";
  const canSubmit =
    !storage || storage.status === "draft" || storage.status === "rejected";

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleSlot(slot: TimeSlot) {
    setForm((current) => {
      if (slot === "anytime") return { ...current, time_slots: ["anytime"] };
      const without = current.time_slots.filter((s) => s !== "anytime" && s !== slot);
      const next = current.time_slots.includes(slot) ? without : [...without, slot];
      return { ...current, time_slots: next };
    });
  }

  async function save(thenSubmit: boolean) {
    setError("");
    setBusy(thenSubmit ? "submit" : "save");
    try {
      const input = toInput(form);
      let saved = storage
        ? await updateStorage(storage.id, input)
        : await createStorage(input);
      if (thenSubmit) saved = await submitStorage(saved.id);
      showToast(
        thenSubmit ? "Sent to the System Admin for approval" : "Storage box saved",
        "success",
      );
      setForm(fromStorage(saved, ""));
      if (!storage) router.replace(`/pitstop/${saved.id}`);
      else onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the storage box");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!storage) return;
    if (!window.confirm(`Delete "${storage.name || "this storage box"}"? This cannot be undone.`)) return;
    setBusy("delete");
    try {
      await removeStorage(storage.id);
      showToast("Storage box deleted", "success");
      router.replace("/pitstop");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the storage box");
      setBusy(null);
    }
  }

  const rateNote = storage?.use_system_rate
    ? `The System Admin charges the system rate of ${money(storage.system_rate_per_hour, "/h")} for this box.`
    : settings
      ? `System rate for ${TEMPERATURE_LABELS[form.temperature].toLowerCase()} storage: ${money(settings.storage_base_rates[form.temperature], "/h")}. The admin may apply it instead of your rate.`
      : null;

  return (
    <div className="grid gap-6 px-4 pb-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        {storage && (storage.status === "rejected" || storage.status === "suspended") && storage.review_note ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4 text-sm">
            <p className="font-semibold text-red-700 dark:text-red-300">
              {storage.status === "rejected" ? "Not approved" : "Suspended"} — note from the System Admin
            </p>
            <p className="mt-1 text-foreground">{storage.review_note}</p>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Storage box</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="storage-name">Storage name</Label>
              <Input
                id="storage-name"
                placeholder="e.g. Back-room fridge"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                disabled={locked}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="storage-company">Company name</Label>
              <Input
                id="storage-company"
                value={form.company_name}
                onChange={(e) => set("company_name", e.target.value)}
                disabled={locked}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>GPS location</CardTitle>
            <p className="text-sm text-muted-foreground">
              Search the address, then drag the pin to the exact drop-off door.
            </p>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            <AddressSearchInput
              value={form.address}
              onChange={(value) => set("address", value)}
              onPick={(place) =>
                setForm((current) => ({
                  ...current,
                  address: place.label,
                  lat: place.lat,
                  lng: place.lng,
                }))
              }
              placeholder="Search the storage address"
              disabled={locked}
            />
            <PinPickerMap
              lat={form.lat}
              lng={form.lng}
              fallback={user?.lat != null && user?.lng != null ? { lat: user.lat, lng: user.lng } : undefined}
              onPick={(lat, lng) =>
                setForm((current) => ({
                  ...current,
                  lat: Math.round(lat * 1e6) / 1e6,
                  lng: Math.round(lng * 1e6) / 1e6,
                }))
              }
              disabled={locked}
            />
            {form.lat != null && form.lng != null ? (
              <p className="text-xs text-muted-foreground">
                {form.lat.toFixed(6)}, {form.lng.toFixed(6)}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Size and capacity</CardTitle>
            <p className="text-sm text-muted-foreground">Inside size of one box, in inches and pounds.</p>
          </CardHeader>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-3 lg:grid-cols-5">
            {(
              [
                ["length_in", "Length (in)"],
                ["width_in", "Width (in)"],
                ["depth_in", "Depth (in)"],
                ["max_weight_lbs", "Max weight (lb)"],
                ["quantity", "Quantity"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={`storage-${key}`}>{label}</Label>
                <Input
                  id={`storage-${key}`}
                  type="number"
                  inputMode="decimal"
                  min={key === "quantity" ? 0 : 0.1}
                  step={key === "quantity" ? 1 : 0.1}
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  disabled={locked}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Temperature and availability</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 p-5">
            <div className="space-y-2">
              <Label>Temperature</Label>
              <div className="flex flex-wrap gap-2">
                {TEMPERATURES.map((temp) => (
                  <ChoiceChip
                    key={temp}
                    active={form.temperature === temp}
                    onClick={() => set("temperature", temp)}
                    disabled={locked}
                  >
                    {TEMPERATURE_LABELS[temp]}
                  </ChoiceChip>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="storage-from">Available from</Label>
                <Input
                  id="storage-from"
                  type="date"
                  value={form.available_from}
                  onChange={(e) => set("available_from", e.target.value)}
                  disabled={locked}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="storage-until">Available until (optional)</Label>
                <Input
                  id="storage-until"
                  type="date"
                  min={form.available_from || undefined}
                  value={form.available_until}
                  onChange={(e) => set("available_until", e.target.value)}
                  disabled={locked}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Time slots</Label>
              <div className="flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => (
                  <ChoiceChip
                    key={slot}
                    active={form.time_slots.includes(slot)}
                    onClick={() => toggleSlot(slot)}
                    disabled={locked}
                  >
                    {slotLabel(slot, settings)}
                  </ChoiceChip>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cost per hour</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            <div className="relative max-w-[220px]">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                type="number"
                min={0}
                step={0.05}
                className="pl-7"
                value={form.user_rate_per_hour}
                onChange={(e) => set("user_rate_per_hour", e.target.value)}
                disabled={locked}
                aria-label="Cost per hour"
              />
            </div>
            {rateNote ? (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
                {rateNote}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Ready for approval</p>
              {storage ? <StorageStatusPill status={storage.status} /> : null}
            </div>
            <ul className="space-y-2 text-sm">
              {Object.keys(STORAGE_FIELD_LABELS).map((field) => {
                const done = !missing.includes(field);
                return (
                  <li key={field} className="flex items-center gap-2">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground/50" />
                    )}
                    <span className={done ? "text-foreground" : "text-muted-foreground"}>
                      {STORAGE_FIELD_LABELS[field]}
                    </span>
                  </li>
                );
              })}
            </ul>
            {storage?.status === "approved" ? (
              <p className="rounded-xl bg-accent px-3 py-2 text-xs text-muted-foreground">
                Changing the location, size, weight, temperature or rate sends this box back for approval.
              </p>
            ) : null}
            {error ? (
              <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                {error}
              </p>
            ) : null}
            <div className="grid gap-2">
              {canSubmit ? (
                <Button
                  size="lg"
                  onClick={() => save(true)}
                  disabled={busy !== null || missing.length > 0 || locked}
                >
                  <Send className="h-4 w-4" />
                  {busy === "submit" ? "Submitting…" : "Submit for approval"}
                </Button>
              ) : null}
              <Button
                size="lg"
                variant={canSubmit ? "outline" : "primary"}
                onClick={() => save(false)}
                disabled={busy !== null || locked}
              >
                {busy === "save" ? "Saving…" : storage ? "Save changes" : "Save draft"}
              </Button>
              {storage ? (
                <Button variant="danger" onClick={remove} disabled={busy !== null}>
                  <Trash2 className="h-4 w-4" />
                  {busy === "delete" ? "Deleting…" : "Delete storage box"}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
        {storage ? (
          <Card>
            <CardContent className="space-y-2 p-5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Rate charged</span>
                <span className="font-semibold">{money(storage.effective_rate_per_hour, "/h")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Rate source</span>
                <span>{storage.rate_source === "system" ? "System rate" : "Your rate"}</span>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}
