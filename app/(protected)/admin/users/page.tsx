"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Search, Users } from "lucide-react";
import { Pager } from "@/components/admin/adminUi";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { RatingBadge } from "@/components/ratings/ratingUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/StatusPill";
import { listAdminUsers } from "@/lib/adminApi";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/UserAvatar";
import type { AdminUserList, AdminUserSummary } from "@/types/admin";
import type { UserRole } from "@/types/auth";

const ROLE_FILTERS: { role: UserRole | ""; label: string }[] = [
  { role: "", label: "All" },
  { role: "driver", label: "Drivers" },
  { role: "sender", label: "Sellers" },
  { role: "receiver", label: "Buyers" },
  { role: "pitstop", label: "Pit-Stop Providers" },
  { role: "admin", label: "Admins" },
];

export default function AdminUsersPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <DashboardShell title="Users" subtitle="Accounts and their status">
        <AdminUsers />
      </DashboardShell>
    </RoleGuard>
  );
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function activity(user: AdminUserSummary): string {
  const s = user.stats;
  const parts = [
    s.sales ? plural(s.sales, "sale", "sales") : "",
    s.purchases ? plural(s.purchases, "purchase", "purchases") : "",
    s.deliveries ? plural(s.deliveries, "delivery", "deliveries") : "",
    s.zones ? plural(s.zones, "zone", "zones") : "",
    s.listings ? plural(s.listings, "listing", "listings") : "",
    s.storages ? plural(s.storages, "storage box", "storage boxes") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "No activity yet";
}

function AdminUsers() {
  const [data, setData] = useState<AdminUserList | null>(null);
  const [role, setRole] = useState<UserRole | "">(() => {
    if (typeof window === "undefined") return "";
    const value = new URLSearchParams(window.location.search).get("role") ?? "";
    return ROLE_FILTERS.some((f) => f.role === value) ? (value as UserRole | "") : "";
  });
  const [status, setStatus] = useState<"" | "active" | "suspended">(() => {
    if (typeof window === "undefined") return "";
    const value = new URLSearchParams(window.location.search).get("status");
    return value === "active" || value === "suspended" ? value : "";
  });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listAdminUsers({ q: query || undefined, role: role || undefined, status: status || undefined, page }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load accounts", "error");
    } finally {
      setLoading(false);
    }
  }, [query, role, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  function chooseRole(next: UserRole | "") {
    setRole(next);
    setPage(1);
    window.history.replaceState(null, "", next ? `/admin/users?role=${next}` : "/admin/users");
  }

  return (
    <div className="space-y-5 px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {ROLE_FILTERS.map((f) => (
            <ChoiceChip key={f.role || "all"} active={role === f.role} onClick={() => chooseRole(f.role)}>
              {f.label}
              {data ? <span className="text-xs opacity-70">{data.role_counts[f.role || "all"]}</span> : null}
            </ChoiceChip>
          ))}
        </div>
        <form
          className="ml-auto flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery(search.trim());
          }}
        >
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | "active" | "suspended");
              setPage(1);
            }}
            className="w-36"
            aria-label="Account status"
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, email, phone or #id"
              className="w-64 pl-9"
              aria-label="Search accounts"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      <Card className={cn("transition-opacity", loading && data && "opacity-60")}>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Types</th>
                  <th className="px-4 py-3 font-medium">Activity</th>
                  <th className="px-4 py-3 font-medium">Rating</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3" aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {data === null ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      Loading…
                    </td>
                  </tr>
                ) : data.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
                          <Users className="h-6 w-6" />
                        </span>
                        <p className="font-medium">No accounts match</p>
                        <p className="text-sm text-muted-foreground">Try another name or type.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  data.items.map((u) => (
                    <tr key={u.id} className="border-b border-border/70 last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Link href={`/admin/users/${u.id}`} className="group flex items-center gap-3">
                          <UserAvatar
                            name={u.full_name}
                            src={u.avatar_url}
                            className="h-10 w-10 rounded-xl text-sm"
                            initialsClassName="bg-accent text-primary"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-medium group-hover:text-primary group-hover:underline">
                              {u.full_name}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {u.email}
                              {u.company_name ? ` · ${u.company_name}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.length ? u.roles.map((r) => <RoleBadge key={r} role={r} />) : <span className="text-xs text-muted-foreground">Not chosen yet</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{activity(u)}</td>
                      <td className="px-4 py-3 text-sm">
                        <RatingBadge average={u.stats.rating} count={u.stats.ratings} />
                      </td>
                      <td className="px-4 py-3">
                        {u.is_active ? (
                          <StatusPill tone="success" dot>
                            Active
                          </StatusPill>
                        ) : (
                          <StatusPill tone="danger" dot>
                            Suspended
                          </StatusPill>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{new Date(u.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label={`Open ${u.full_name}`}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {data ? <Pager page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
