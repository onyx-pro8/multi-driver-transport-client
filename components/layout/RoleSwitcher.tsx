"use client";

import Link from "next/link";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { roleIcon, roleLabel } from "@/components/ui/RoleBadge";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";

const ORDER: UserRole[] = ["driver", "sender", "receiver", "pitstop", "admin"];

/** Switch the dashboard between the participant types this account holds. */
export function RoleSwitcher() {
  const { user, switchRole } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<UserRole | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const held = ORDER.filter((role) => (user.roles ?? [user.role]).includes(role));
  const CurrentIcon = roleIcon(user.role);
  const canAdd = user.role !== "admin" || held.length > 1;

  async function choose(role: UserRole) {
    if (role === user?.role) {
      setOpen(false);
      return;
    }
    setBusy(role);
    try {
      await switchRole(role);
      setOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not switch role", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-10 inline-flex items-center gap-2 rounded-full border border-border bg-card pl-2 pr-3 text-sm font-medium hover:bg-muted transition-colors"
      >
        <span className="h-7 w-7 inline-flex items-center justify-center rounded-full bg-accent text-primary">
          <CurrentIcon className="h-4 w-4" />
        </span>
        <span className="hidden sm:inline max-w-[140px] truncate">{roleLabel(user.role)}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-card p-1.5 shadow-float z-50"
        >
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Use MDTMS as
          </p>
          {held.map((role) => {
            const Icon = roleIcon(role);
            const active = role === user.role;
            return (
              <button
                key={role}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                disabled={busy !== null}
                onClick={() => choose(role)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-left transition-colors",
                  active ? "bg-accent text-foreground" : "hover:bg-muted",
                )}
              >
                <Icon className="h-4 w-4 text-primary" />
                <span className="flex-1">{roleLabel(role)}</span>
                {active ? <Check className="h-4 w-4 text-primary" /> : null}
                {busy === role ? (
                  <span className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                ) : null}
              </button>
            );
          })}
          {canAdd ? (
            <Link
              href="/welcome?edit=1"
              onClick={() => setOpen(false)}
              className="mt-1 flex items-center gap-3 rounded-xl border-t border-border px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
              Add or remove participant types
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
