"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Mail, MapPinned, Truck, UserMinus, Users } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { useAuth } from "@/hooks/useAuth";
import {
  inviteCompanyDriver,
  leaveCompany,
  listCompanyJobs,
  listCompanyMembers,
  listMemberZones,
  listMyCompanies,
  removeCompanyDriver,
  respondToCompany,
} from "@/lib/mdtmsApi";
import { money, slotsSummary } from "@/lib/mdtmsLabels";
import { showToast } from "@/lib/toast";
import { formatDate } from "@/lib/utils";
import type { DriverZone } from "@/types";
import type { CompanyJob, CompanyMember, CompanyMembership } from "@/types/mdtms";

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function jobTone(job: CompanyJob): StatusTone {
  if (job.leg_status === "delivered" || job.tracking_status === "delivered") return "done";
  if (job.confirmation_status === "rejected") return "danger";
  if (job.confirmation_status === "accepted") return job.leg_status ? "transit" : "success";
  return "waiting";
}

function jobLabel(job: CompanyJob): string {
  if (job.leg_status) return job.leg_status.replace(/_/g, " ");
  if (job.confirmation_status) return job.confirmation_status;
  return "awaiting confirmation";
}

export default function CompanyPage() {
  return (
    <RoleGuard allow={["driver"]}>
      <DashboardShell
        title="Company"
        subtitle="Your drivers, their zones and invitations"
      >
        <CompanyContent />
      </DashboardShell>
    </RoleGuard>
  );
}

function CompanyContent() {
  const { user } = useAuth();
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [jobs, setJobs] = useState<CompanyJob[]>([]);
  const [companies, setCompanies] = useState<CompanyMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [zonesFor, setZonesFor] = useState<CompanyMember | null>(null);
  const [memberZones, setMemberZones] = useState<DriverZone[]>([]);

  const load = useCallback(async () => {
    try {
      const [m, j, c] = await Promise.all([listCompanyMembers(), listCompanyJobs(), listMyCompanies()]);
      setMembers(m.items);
      setJobs(j.items);
      setCompanies(c.items);
    } catch (err) {
      showToast(errorText(err, "Could not load your company"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    try {
      const res = await inviteCompanyDriver(email.trim());
      setMembers(res.items);
      setEmail("");
      showToast("Invitation sent. The driver joins once they accept.", "success");
    } catch (err) {
      showToast(errorText(err, "Could not invite the driver"), "error");
    } finally {
      setInviting(false);
    }
  }

  async function remove(member: CompanyMember) {
    const verb = member.status === "invited" ? "Cancel the invitation for" : "Remove";
    if (!confirm(`${verb} ${member.full_name}?`)) return;
    setBusyId(member.driver_user_id);
    try {
      await removeCompanyDriver(member.driver_user_id);
      if (zonesFor?.driver_user_id === member.driver_user_id) setZonesFor(null);
      await load();
      showToast(member.status === "invited" ? "Invitation cancelled." : "Driver removed.", "success");
    } catch (err) {
      showToast(errorText(err, "Could not remove the driver"), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function showZones(member: CompanyMember) {
    setZonesFor(member);
    setMemberZones([]);
    try {
      const res = await listMemberZones(member.driver_user_id);
      setMemberZones(res.items);
    } catch (err) {
      showToast(errorText(err, "Could not load the driver's zones"), "error");
    }
  }

  async function respond(company: CompanyMembership, accept: boolean) {
    setBusyId(company.company_user_id);
    try {
      const res = await respondToCompany(company.company_user_id, accept);
      setCompanies(res.items);
      showToast(accept ? `You joined ${company.company_name}.` : "Invitation declined.", "success");
    } catch (err) {
      showToast(errorText(err, "Could not answer the invitation"), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function leave(company: CompanyMembership) {
    if (!confirm(`Leave ${company.company_name}?`)) return;
    setBusyId(company.company_user_id);
    try {
      await leaveCompany(company.company_user_id);
      await load();
      showToast(`You left ${company.company_name}.`, "success");
    } catch (err) {
      showToast(errorText(err, "Could not leave the company"), "error");
    } finally {
      setBusyId(null);
    }
  }

  const activeMembers = members.filter((m) => m.status === "active");
  const openJobs = jobs.filter((j) => j.leg_status !== "delivered" && j.confirmation_status !== "rejected");

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Stat icon={<Building2 className="h-5 w-5" />} label="Company" value={user?.company_name || user?.full_name || "—"} />
        <Stat
          icon={<Users className="h-5 w-5" />}
          label="Drivers"
          value={String(activeMembers.length)}
          sub={`${members.length - activeMembers.length} invitation(s) waiting`}
        />
        <Stat icon={<Truck className="h-5 w-5" />} label="Open jobs" value={String(openJobs.length)} sub={`${jobs.length} in total`} />
      </section>

      {companies.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Companies you drive for</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {companies.map((c) => (
              <div
                key={c.company_user_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div>
                  <p className="font-semibold">{c.company_name}</p>
                  <p className="text-xs text-muted-foreground">
                    Owner: {c.owner_name} ·{" "}
                    {c.status === "active" && c.joined_at
                      ? `joined ${formatDate(c.joined_at)}`
                      : `invited ${formatDate(c.invited_at)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {c.status === "invited" ? (
                    <>
                      <StatusPill tone="waiting" dot>
                        Invitation
                      </StatusPill>
                      <Button size="sm" disabled={busyId === c.company_user_id} onClick={() => respond(c, true)}>
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === c.company_user_id}
                        onClick={() => respond(c, false)}
                      >
                        Decline
                      </Button>
                    </>
                  ) : (
                    <>
                      <StatusPill tone="success" dot>
                        Member
                      </StatusPill>
                      <Button size="sm" variant="ghost" disabled={busyId === c.company_user_id} onClick={() => leave(c)}>
                        Leave
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">Your drivers</CardTitle>
          <form onSubmit={invite} className="flex w-full max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Driver's email"
                className="pl-9"
                aria-label="Driver's email"
              />
            </div>
            <Button type="submit" disabled={inviting || !email.trim()}>
              {inviting ? "Inviting…" : "Invite driver"}
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          ) : members.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No drivers yet. Invite a driver by the email on their MDTMS account. They must have the Driver role.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-4 font-medium">Driver</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Zones</th>
                    <th className="py-2 pr-4 font-medium">Active jobs</th>
                    <th className="py-2 pr-4 font-medium">Since</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.driver_user_id} className="border-b border-border/70 last:border-0">
                      <td className="py-3 pr-4">
                        <p className="font-medium">{m.full_name}</p>
                        <p className="text-xs text-muted-foreground">{m.email}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusPill tone={m.status === "active" ? "success" : "waiting"} dot>
                          {m.status === "active" ? "Active" : "Invited"}
                        </StatusPill>
                      </td>
                      <td className="py-3 pr-4">{m.zone_count}</td>
                      <td className="py-3 pr-4">{m.active_jobs}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {formatDate(m.joined_at ?? m.invited_at)}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center justify-end gap-1">
                          {m.status === "active" && (
                            <Button size="sm" variant="ghost" onClick={() => showZones(m)}>
                              <MapPinned className="mr-1 h-4 w-4" />
                              Zones
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === m.driver_user_id}
                            onClick={() => remove(m)}
                            aria-label={`Remove ${m.full_name}`}
                          >
                            <UserMinus className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {zonesFor && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">{zonesFor.full_name}&apos;s zones</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setZonesFor(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent>
            {memberZones.length === 0 ? (
              <p className="text-sm text-muted-foreground">No zones to show.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {memberZones.map((z) => (
                  <div key={z.id} className="rounded-xl border border-border p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{z.zone_name}</p>
                      <StatusPill tone={z.available ? "success" : "neutral"}>
                        {z.available ? "Available" : "Off"}
                      </StatusPill>
                    </div>
                    <p className="mt-1 capitalize text-muted-foreground">
                      {z.transport_mode} · {z.cell_count} cells
                    </p>
                    <p className="mt-2">
                      {slotsSummary(z.time_slots ?? ["anytime"])}
                      {z.cooler_available ? " · Cooler" : ""}
                    </p>
                    <p className="text-muted-foreground">
                      {z.pitstop ? `Pit-Stop: ${z.pitstop.name}` : "No Pit-Stop"}
                      {z.minimum_fee != null ? ` · min ${money(z.minimum_fee)}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Company jobs</CardTitle>
        </CardHeader>
        <CardContent>
          {jobs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No jobs yet. Route segments given to you or your drivers show here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-4 font-medium">Order</th>
                    <th className="py-2 pr-4 font-medium">Segment</th>
                    <th className="py-2 pr-4 font-medium">Driver</th>
                    <th className="py-2 pr-4 font-medium">Fee</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j.segment_id} className="border-b border-border/70 last:border-0">
                      <td className="py-3 pr-4 font-medium">#{j.order_id}</td>
                      <td className="py-3 pr-4">Segment {j.segment_index + 1}</td>
                      <td className="py-3 pr-4">{j.driver_name}</td>
                      <td className="py-3 pr-4">{j.final_cost != null ? money(j.final_cost, ` ${j.currency}`) : "—"}</td>
                      <td className="py-3 pr-4">
                        <StatusPill tone={jobTone(j)} dot className="capitalize">
                          {jobLabel(j)}
                        </StatusPill>
                      </td>
                      <td className="py-3 text-muted-foreground">{formatDate(j.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="truncate text-xl font-semibold tracking-tight">{value}</p>
            {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
