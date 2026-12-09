"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  Calendar,
  Camera,
  Crosshair,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMapDefaultLocation } from "@/hooks/useMapDefaultLocation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AddressSearchInput } from "@/components/ui/AddressSearchInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { fetchAvatarConfig, updateProfile, uploadAvatar, type AvatarConfig, type ProfileChanges } from "@/lib/auth";
import { AVATAR_ACCEPT, prepareAvatarImage } from "@/lib/avatarImage";
import { reverseGeocode } from "@/lib/places";
import { showToast } from "@/lib/toast";
import type { User } from "@/types/auth";

const PinPickerMap = dynamic(() => import("@/components/map/PinPickerMap").then((m) => m.PinPickerMap), {
  ssr: false,
  loading: () => <div className="h-[280px] w-full animate-pulse rounded-2xl bg-muted" />,
});

/** The profile fields being edited. Email and the join date are not among them: they cannot be changed. */
interface Draft {
  full_name: string;
  company_name: string;
  phone: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

type FieldErrors = Partial<Record<"full_name" | "phone", string>>;

const TEXT_FIELDS = ["full_name", "company_name", "phone", "address"] as const;

function draftFrom(user: User): Draft {
  return {
    full_name: user.full_name,
    company_name: user.company_name,
    phone: user.phone,
    address: user.address,
    lat: user.lat,
    lng: user.lng,
  };
}

function sameDraft(a: Draft, b: Draft): boolean {
  return TEXT_FIELDS.every((key) => a[key] === b[key]) && a.lat === b.lat && a.lng === b.lng;
}

/** Only what differs from the saved account; the two coordinates always travel together. */
function changesFrom(draft: Draft, user: User): ProfileChanges {
  const changes: ProfileChanges = {};
  for (const key of TEXT_FIELDS) {
    if (draft[key].trim() !== user[key]) changes[key] = draft[key].trim();
  }
  if (draft.lat !== user.lat || draft.lng !== user.lng) {
    changes.lat = draft.lat;
    changes.lng = draft.lng;
  }
  return changes;
}

/** The same rule the server applies. */
function phoneProblem(phone: string): string | undefined {
  const value = phone.trim();
  if (!value) return undefined;
  if (!/^\+?[\d\s().-]+$/.test(value)) return "Use digits, spaces, dashes, brackets and a leading +";
  const digits = value.replace(/\D/g, "").length;
  if (digits < 7 || digits > 15) return "Enter a phone number with 7 to 15 digits";
  return undefined;
}

function validate(draft: Draft, user: User): FieldErrors {
  const errors: FieldErrors = {};
  if (!draft.full_name.trim()) errors.full_name = "Enter your name";
  // A number saved before this rule existed is left alone until it is edited.
  if (draft.phone.trim() !== user.phone) {
    const phone = phoneProblem(draft.phone);
    if (phone) errors.phone = phone;
  }
  return errors;
}

const toSixPlaces = (n: number) => Math.round(n * 1e6) / 1e6;

function memberSince(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export function SettingsPage() {
  const { user, logout, setCurrentUser } = useAuth();
  const fallbackLocation = useMapDefaultLocation();

  const [draft, setDraft] = useState<Draft | null>(null);
  const [base, setBase] = useState<User | null>(null);
  // Follow the account (a fresher copy from the server, a new photo) while nothing is edited; keep edits otherwise.
  if (user && user !== base) {
    setBase(user);
    if (!draft || !base || sameDraft(draft, draftFrom(base))) setDraft(draftFrom(user));
  }

  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const changes = useMemo(() => (user && draft ? changesFrom(draft, user) : {}), [draft, user]);
  const dirty = Object.keys(changes).length > 0;

  // Ask before closing the tab on unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    if (key === "full_name" || key === "phone") setErrors((current) => ({ ...current, [key]: undefined }));
    setSaveError(null);
  }

  // --- Photo -------------------------------------------------------------------

  const fileInput = useRef<HTMLInputElement>(null);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig | null>(null);
  const [photoBusy, setPhotoBusy] = useState<"upload" | "remove" | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAvatarConfig()
      .then((config) => active && setAvatarConfig(config))
      .catch(() => active && setAvatarConfig({ enabled: false, max_bytes: 0 }));
    return () => {
      active = false;
    };
  }, []);

  async function onPhotoChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !avatarConfig?.enabled) return;
    setPhotoBusy("upload");
    setPhotoError(null);
    try {
      const photo = await prepareAvatarImage(file, avatarConfig.max_bytes);
      setCurrentUser(await uploadAvatar(photo));
      showToast("Photo updated", "success");
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "The photo could not be uploaded");
    } finally {
      setPhotoBusy(null);
    }
  }

  async function removePhoto() {
    setPhotoBusy("remove");
    setPhotoError(null);
    try {
      const { user: updated } = await updateProfile({ avatar_url: "" });
      setCurrentUser(updated);
      showToast("Photo removed", "success");
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "The photo could not be removed");
    } finally {
      setPhotoBusy(null);
    }
  }

  // --- Location ----------------------------------------------------------------

  // Whether the address text came from a search, the map or the browser, so moving the pin
  // may rename it. Null until the location is touched: then only an empty address is filled in.
  const addressIsAutomatic = useRef<boolean | null>(null);
  const geocoding = useRef<AbortController | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  async function nameSpot(lat: number, lng: number) {
    geocoding.current?.abort();
    const controller = new AbortController();
    geocoding.current = controller;
    const place = await reverseGeocode(lat, lng, controller.signal, 18);
    if (controller.signal.aborted || !place?.display_name) return;
    update("address", place.display_name);
  }

  function placePin(lat: number, lng: number) {
    const rename = addressIsAutomatic.current ?? !draft?.address.trim();
    setDraft((current) => (current ? { ...current, lat: toSixPlaces(lat), lng: toSixPlaces(lng) } : current));
    setLocationNote(null);
    setSaveError(null);
    if (rename) {
      addressIsAutomatic.current = true;
      void nameSpot(lat, lng);
    }
  }

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocationNote("This browser cannot share your location. Search the address instead.");
      return;
    }
    setLocating(true);
    setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        addressIsAutomatic.current = true;
        placePin(position.coords.latitude, position.coords.longitude);
      },
      (err) => {
        setLocating(false);
        setLocationNote(
          err.code === err.PERMISSION_DENIED
            ? "Location access is blocked for this site. Allow it in the browser, or search the address instead."
            : "Your location could not be found. Search the address instead."
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 }
    );
  }

  function clearLocation() {
    geocoding.current?.abort();
    addressIsAutomatic.current = true;
    setDraft((current) => (current ? { ...current, address: "", lat: null, lng: null } : current));
    setLocationNote(null);
    setSaveError(null);
  }

  // --- Save --------------------------------------------------------------------

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!user || !draft || !dirty || saving) return;
    const problems = validate(draft, user);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { user: updated } = await updateProfile(changes);
      setCurrentUser(updated);
      setDraft(draftFrom(updated));
      addressIsAutomatic.current = null;
      showToast("Profile saved", "success");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Your profile could not be saved");
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    geocoding.current?.abort();
    if (user) setDraft(draftFrom(user));
    addressIsAutomatic.current = null;
    setErrors({});
    setSaveError(null);
    setLocationNote(null);
  }

  if (!user || !draft) {
    return (
      <DashboardShell title="Settings" subtitle="Your profile, contact details and location">
        <div className="space-y-6 px-4 pb-10 sm:px-6">
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="h-96 animate-pulse rounded-2xl bg-muted" />
            <div className="h-96 animate-pulse rounded-2xl bg-muted" />
          </div>
        </div>
      </DashboardShell>
    );
  }

  const photoEnabled = avatarConfig?.enabled === true;
  const hasPin = draft.lat != null && draft.lng != null;

  return (
    <DashboardShell title="Settings" subtitle="Your profile, contact details and location">
      <div className="space-y-6 px-4 pb-10 sm:px-6">
        <Card>
          <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="relative self-start sm:self-center">
              <UserAvatar
                name={user.full_name}
                src={user.avatar_url}
                className="h-24 w-24 rounded-2xl text-3xl"
                initialsClassName="shadow-card"
              />
              {photoBusy ? (
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/45">
                  <Loader2 aria-hidden className="h-6 w-6 animate-spin text-white" />
                </span>
              ) : null}
              {photoEnabled ? (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={photoBusy !== null}
                  aria-label={user.avatar_url ? "Change photo" : "Add a photo"}
                  title={user.avatar_url ? "Change photo" : "Add a photo"}
                  className="absolute -bottom-2 -right-2 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-card transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-semibold">{user.full_name}</h2>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <RoleBadge role={user.role} size="md" />
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    user.is_active
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {user.is_active ? "Active" : "Disabled"}
                </span>
                {user.role === "driver" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Star className="h-3 w-3" />
                    Trust {user.trustworthiness}
                  </span>
                ) : null}
              </div>

              {photoEnabled ? (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    disabled={photoBusy !== null}
                    className="font-medium text-primary hover:underline disabled:opacity-60"
                  >
                    {photoBusy === "upload" ? "Uploading…" : user.avatar_url ? "Change photo" : "Add a photo"}
                  </button>
                  {user.avatar_url ? (
                    <button
                      type="button"
                      onClick={removePhoto}
                      disabled={photoBusy !== null}
                      className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-danger disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {photoBusy === "remove" ? "Removing…" : "Remove"}
                    </button>
                  ) : null}
                  <span className="text-xs text-muted-foreground">JPG, PNG, WebP or GIF</span>
                </div>
              ) : avatarConfig && user.role === "admin" ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Profile photos are off: set CLOUDINARY_URL in the server settings to turn them on.
                </p>
              ) : null}
              {photoError ? (
                <p role="alert" className="mt-2 text-sm text-danger">
                  {photoError}
                </p>
              ) : null}
              <input
                ref={fileInput}
                type="file"
                accept={AVATAR_ACCEPT}
                onChange={onPhotoChosen}
                className="hidden"
                tabIndex={-1}
                aria-hidden
              />
            </div>

            <Button variant="danger" type="button" onClick={() => logout()} className="-ml-4 self-start sm:ml-0 sm:self-center">
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </CardContent>
        </Card>

        <form onSubmit={save} noValidate className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Personal details</CardTitle>
                <CardDescription>How people on MDTMS see and reach you.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field id="profile-name" label="Full name" error={errors.full_name}>
                  <Input
                    id="profile-name"
                    autoComplete="name"
                    maxLength={120}
                    value={draft.full_name}
                    onChange={(e) => update("full_name", e.target.value)}
                    aria-invalid={errors.full_name ? true : undefined}
                    aria-describedby={errors.full_name ? "profile-name-error" : undefined}
                  />
                </Field>
                <Field id="profile-company" label="Company" hint="Optional">
                  <Input
                    id="profile-company"
                    autoComplete="organization"
                    maxLength={120}
                    placeholder="e.g. Corner Box Storage"
                    value={draft.company_name}
                    onChange={(e) => update("company_name", e.target.value)}
                  />
                </Field>
                <Field id="profile-phone" label="Phone" error={errors.phone}>
                  <Input
                    id="profile-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={32}
                    placeholder="e.g. +1 416 555 0100"
                    value={draft.phone}
                    onChange={(e) => update("phone", e.target.value)}
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={errors.phone ? "profile-phone-error" : undefined}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <LockedField
                    icon={Mail}
                    label="Email"
                    value={user.email}
                    note={user.szp_linked ? "Your Safe Zone Patrol sign-in" : "You sign in with it"}
                  />
                  <LockedField icon={Calendar} label="Member since" value={memberSince(user.created_at)} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Location</CardTitle>
                <CardDescription>
                  Your maps start here, and new listings, storage and orders use it as their address.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Field id="profile-address" label="Address">
                  <AddressSearchInput
                    id="profile-address"
                    value={draft.address}
                    placeholder="Search your street address"
                    onChange={(text) => {
                      addressIsAutomatic.current = false;
                      geocoding.current?.abort();
                      update("address", text);
                    }}
                    onPick={(place) => {
                      addressIsAutomatic.current = true;
                      setDraft((current) =>
                        current
                          ? { ...current, address: place.label, lat: toSixPlaces(place.lat), lng: toSixPlaces(place.lng) }
                          : current
                      );
                      setLocationNote(null);
                    }}
                  />
                </Field>
                <PinPickerMap lat={draft.lat} lng={draft.lng} onPick={placePin} fallback={fallbackLocation ?? undefined} height={280} />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
                    <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0" />
                    {hasPin ? (
                      <span className="font-mono">
                        {draft.lat!.toFixed(5)}, {draft.lng!.toFixed(5)}
                      </span>
                    ) : (
                      "No pin yet: search the address or click the map"
                    )}
                  </span>
                  <span className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={locateMe}
                      disabled={locating}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-60"
                    >
                      {locating ? <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" /> : <Crosshair aria-hidden className="h-3.5 w-3.5" />}
                      Use my location
                    </button>
                    {hasPin || draft.address ? (
                      <button type="button" onClick={clearLocation} className="font-medium text-muted-foreground hover:text-danger">
                        Clear
                      </button>
                    ) : null}
                  </span>
                </div>
                {locationNote ? (
                  <p role="alert" className="text-xs text-danger">
                    {locationNote}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {dirty || saving || saveError ? (
            <div className="sticky bottom-0 z-20">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-card-lg backdrop-blur">
                {/* On a phone the buttons say enough; an error gets its own row. */}
                <p
                  role={saveError ? "alert" : undefined}
                  className={
                    saveError
                      ? "min-w-0 basis-full text-sm text-danger sm:flex-1 sm:basis-auto"
                      : "hidden min-w-0 flex-1 text-sm text-muted-foreground sm:block"
                  }
                >
                  {saveError ?? "You have unsaved changes."}
                </p>
                <Button type="button" variant="ghost" onClick={discard} disabled={saving} className="ml-auto">
                  Discard
                </Button>
                <Button type="submit" disabled={saving || !dirty}>
                  {saving ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : null}
                  Save changes
                </Button>
              </div>
            </div>
          ) : null}
        </form>

        {user.role === "admin" ? (
          <Card>
            <CardHeader>
              <CardTitle>Platform</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Time slots, driver reply limits, storage rates, the booking fee and regional pricing are in System settings.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin/settings"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <SlidersHorizontal className="h-4 w-4" /> System settings
                </Link>
                <Link
                  href="/admin/users"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  <Users className="h-4 w-4" /> Users
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </DashboardShell>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A detail shown with the form that cannot be changed here. */
function LockedField({ icon: Icon, label, value, note }: { icon: typeof Mail; label: string; value: string; note?: string }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label}
        <Lock aria-label="Can't be changed" className="h-3 w-3" />
      </p>
      <div className="flex h-10 items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 text-sm text-muted-foreground">
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        <span className="truncate">{value}</span>
      </div>
      {note ? <p className="text-[11px] text-muted-foreground">{note}</p> : null}
    </div>
  );
}
