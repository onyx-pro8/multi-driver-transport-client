"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Search, UserCheck } from "lucide-react";
import { Pager } from "@/components/admin/adminUi";
import { REGISTRATION_PILLS } from "@/components/payments/paymentUi";
import { ChoiceChip } from "@/components/pitstop/pitstopUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { StatusPill } from "@/components/ui/StatusPill";
import { listPayees, setPayoutExempt } from "@/lib/payoutApi";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { PayeeFilter, PayeePage, PayeeSummary } from "@/types/payouts";

const FILTERS: { key: PayeeFilter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "active", label: "Registered" },
  { key: "waiting", label: "Still to register" },
  { key: "blocked", label: "Cannot take work" },
  { key: "exempt", label: "Excused" },
];

/** Sellers, drivers and Pit-Stop providers, and where each stands with the registration for payouts. */
export function PaymentsPeople() {
  const [data, setData] = useState<PayeePage | null>(null);
  const [show, setShow] = useState<PayeeFilter>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [excusing, setExcusing] = useState<PayeeSummary | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listPayees({ q: query || undefined, show, page }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load the people", "error");
    } finally {
      setLoading(false);
    }
  }, [query, show, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function askAgain(person: PayeeSummary) {
    if (!window.confirm(`Should ${person.full_name} have to register for payouts like everybody else?`)) return;
    try {
      await setPayoutExempt(person.user_id, false);
      showToast(`${person.full_name} has to register again.`, "success");
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <ChoiceChip
              key={f.key}
              active={show === f.key}
              onClick={() => {
                setShow(f.key);
                setPage(1);
              }}
            >
              {f.label}
              {data ? <span className="text-xs opacity-70">{data.counts[f.key]}</span> : null}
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
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" className="w-56 pl-9" aria-label="Search people" />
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
                  <th className="px-4 py-3 font-medium">Person</th>
                  <th className="px-4 py-3 font-medium">Types</th>
                  <th className="px-4 py-3 font-medium">Registration</th>
                  <th className="px-4 py-3" aria-label="Change" />
                </tr>
              </thead>
              <tbody>
                {data === null ? (
                  <Empty>Loading…</Empty>
                ) : data.items.length === 0 ? (
                  <Empty>{query ? "Nobody matches. Try another name." : "Nobody here."}</Empty>
                ) : (
                  data.items.map((person) => (
                    <PersonRow key={person.user_id} person={person} onExcuse={() => setExcusing(person)} onAskAgain={() => void askAgain(person)} />
                  ))
                )}
              </tbody>
            </table>
          </div>
          {data ? <Pager page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} /> : null}
        </CardContent>
      </Card>

      {excusing ? (
        <ExcuseDialog
          person={excusing}
          onClose={() => setExcusing(null)}
          onDone={() => {
            setExcusing(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

function PersonRow({ person, onExcuse, onAskAgain }: { person: PayeeSummary; onExcuse: () => void; onAskAgain: () => void }) {
  const pill = REGISTRATION_PILLS[person.status];
  return (
    <tr className="border-b border-border/70 last:border-0 hover:bg-muted/40">
      <td className="px-4 py-3">
        <Link href={`/admin/users/${person.user_id}`} className="font-medium hover:text-primary hover:underline">
          {person.full_name}
        </Link>
        <span className="block text-xs text-muted-foreground">{person.email}</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {person.roles.map((role) => (
            <RoleBadge key={role} role={role} />
          ))}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill tone={pill.tone} dot>
            {pill.label}
          </StatusPill>
          {person.blocked ? <StatusPill tone="danger">Cannot take work</StatusPill> : null}
          {person.exempt ? <StatusPill>Excused</StatusPill> : null}
        </div>
        {person.exempt_note ? <p className="mt-1 max-w-sm break-words text-xs text-muted-foreground">{person.exempt_note}</p> : null}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right">
        {person.exempt ? (
          <Button size="sm" variant="outline" onClick={onAskAgain}>
            End the exception
          </Button>
        ) : person.status !== "active" ? (
          <Button size="sm" variant="ghost" onClick={onExcuse}>
            <UserCheck className="h-4 w-4" /> Excuse
          </Button>
        ) : null}
      </td>
    </tr>
  );
}

/** Lets one person work without registering. The reason stays in the list. */
function ExcuseDialog({ person, onClose, onDone }: { person: PayeeSummary; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await setPayoutExempt(person.user_id, true, note);
      showToast(`${person.full_name} may work without registering.`, "success");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy="excuse-title" busy={busy} className="max-w-md">
      <form onSubmit={(e) => void save(e)} className="space-y-5 overflow-y-auto p-6">
        <div className="space-y-1">
          <h2 id="excuse-title" className="text-lg font-semibold">
            Let {person.full_name} work without registering?
          </h2>
          <p className="text-sm text-muted-foreground">They still cannot be paid by card, so their jobs are only orders paid another way.</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Why?</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="For example: is paid by invoice" />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || note.trim().length < 3}>
            {busy ? "Saving…" : "Excuse"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
