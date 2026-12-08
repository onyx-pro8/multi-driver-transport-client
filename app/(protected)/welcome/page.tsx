"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { roleDescription, roleIcon, roleLabel } from "@/components/ui/RoleBadge";
import { useAuth } from "@/hooks/useAuth";
import { saveParticipantRoles } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { ParticipantRole, User } from "@/types/auth";

const PARTICIPANTS: { role: ParticipantRole; detail: string }[] = [
  { role: "receiver", detail: "Open a product from a Safe Zone Patrol message, order it and track it to your door." },
  { role: "sender", detail: "Post items, broadcast them to nearby buyers and send accepted orders along a driver route." },
  { role: "driver", detail: "Add the zones you cover, your time slots and fees, and carry route segments." },
  { role: "pitstop", detail: "List storage boxes where drivers hand packages over to the next driver." },
];

function initialRoles(user: User | null, editing: boolean): ParticipantRole[] {
  if (!user || !editing) return [];
  return (user.roles ?? [user.role]).filter((role): role is ParticipantRole => role !== "admin");
}

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/welcome")) {
    return "/dashboard";
  }
  return value;
}

function WelcomeContent() {
  const { user, setCurrentUser } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const editing = params.get("edit") === "1" || Boolean(user?.roles_chosen);
  const next = safeNext(params.get("next"));

  const [roles, setRoles] = useState<ParticipantRole[]>(() => initialRoles(user, editing));
  const [active, setActive] = useState<ParticipantRole | null>(() => {
    const current = user?.role;
    return current && current !== "admin" && editing ? current : null;
  });
  const [companyName, setCompanyName] = useState(user?.company_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({
    lat: user?.lat ?? null,
    lng: user?.lng ?? null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startRole = active && roles.includes(active) ? active : roles[0] ?? null;

  function toggle(role: ParticipantRole) {
    setRoles((current) =>
      current.includes(role) ? current.filter((item) => item !== role) : [...current, role],
    );
  }

  async function submit() {
    if (roles.length === 0) {
      setError("Choose at least one participant type.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const { user: updated } = await saveParticipantRoles({
        roles,
        active_role: startRole ?? undefined,
        company_name: companyName.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
      });
      setCurrentUser(updated);
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your participant types");
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <BrandWordmark />
          {user ? <span className="text-sm text-muted-foreground">{user.full_name}</span> : null}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {editing ? "Participant types" : "Welcome to MDTMS"}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">How will you use MDTMS?</h1>
          <p className="mt-2 text-muted-foreground">
            Pick every type that applies. You can switch between them at any time from the top bar.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {PARTICIPANTS.map(({ role, detail }) => {
            const Icon = roleIcon(role);
            const selected = roles.includes(role);
            return (
              <button
                key={role}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(role)}
                className={cn(
                  "group relative flex gap-4 rounded-2xl border bg-card p-5 text-left shadow-card transition-all",
                  selected
                    ? "border-primary ring-2 ring-primary/25"
                    : "border-border hover:border-primary/50",
                )}
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors",
                    selected ? "bg-primary text-primary-foreground" : "bg-accent text-primary",
                  )}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{roleLabel(role)}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{detail}</span>
                </span>
                <span
                  className={cn(
                    "absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full border",
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {selected ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </button>
            );
          })}
        </div>

        {roles.length > 1 ? (
          <div className="mt-6">
            <Label>Start as</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {roles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActive(role)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm transition-colors",
                    startRole === role
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  {roleLabel(role)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <section className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-semibold">Contact details</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sellers and Pit-Stop Providers need an address for pickups and storage. You can change this later in Settings.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="company">Business name (optional)</Label>
              <Input id="company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Address</Label>
              <AddressSearchInput
                id="address"
                value={address}
                onChange={(text) => {
                  setAddress(text);
                  setCoords({ lat: null, lng: null });
                }}
                onPick={(place) => {
                  setAddress(place.label);
                  setCoords({ lat: place.lat, lng: place.lng });
                }}
                placeholder="Search your street address"
              />
            </div>
          </div>
        </section>

        {error ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={submit} disabled={saving || roles.length === 0}>
            {saving ? "Saving…" : editing ? "Save participant types" : "Continue to dashboard"}
          </Button>
          {editing ? (
            <Button size="lg" variant="ghost" onClick={() => router.back()} disabled={saving}>
              Cancel
            </Button>
          ) : null}
          {startRole ? (
            <span className="text-sm text-muted-foreground">
              You will start as <strong className="text-foreground">{roleLabel(startRole)}</strong>.{" "}
              {roleDescription(startRole)}
            </span>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={null}>
      <WelcomeContent />
    </Suspense>
  );
}
