"use client";

import Link from "next/link";
import { LogOut, Settings as SettingsIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";

interface UserMenuProps {
  compact?: boolean;
}

export function UserMenu({ compact }: UserMenuProps) {
  const { user, logout } = useAuth();

  if (!user) return null;

  if (compact) {
    // Lives at the bottom of the sidebar. Minimised, only the photo stays; the top bar still has Log out.
    return (
      <div className="border-t border-sidebar-border px-4 py-4 flex items-center gap-3 lg:collapsed:px-5">
        <Link
          href="/settings"
          aria-label="Open settings"
          data-rail-tip={user.full_name}
          className="shrink-0 rounded-full hover:opacity-90 transition-opacity"
        >
          <UserAvatar name={user.full_name} src={user.avatar_url} className="h-9 w-9 rounded-full text-sm" />
        </Link>
        <div className="min-w-0 flex-1 lg:collapsed:hidden">
          <p className="text-sm font-medium text-sidebar-strong truncate">{user.full_name}</p>
          <p className="text-xs text-sidebar-muted truncate">{user.email}</p>
        </div>
        <button
          type="button"
          aria-label="Log out"
          onClick={() => logout()}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-strong shrink-0 lg:collapsed:hidden"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    // From 2xl the name makes the pill taller; pl-2 keeps the photo centred in its rounded end.
    <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-card pl-1 pr-1.5 py-1 2xl:pl-2">
      <Link
        href="/settings"
        aria-label="Open settings"
        className="shrink-0 rounded-full hover:opacity-90 transition-opacity"
      >
        <UserAvatar name={user.full_name} src={user.avatar_url} className="h-8 w-8 rounded-full text-xs font-bold" />
      </Link>
      <div className="hidden 2xl:flex flex-col leading-tight">
        <span className="text-sm font-medium max-w-[120px] truncate">
          {user.full_name.split(" ")[0]}
        </span>
        <RoleBadge role={user.role} className="-ml-0.5" />
      </div>
      <Link
        href="/settings"
        aria-label="Account settings"
        className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
      >
        <SettingsIcon className="h-4 w-4" />
      </Link>
      <Button variant="ghost" size="sm" aria-label="Log out" onClick={() => logout()}>
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
