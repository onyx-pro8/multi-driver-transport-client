"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StorageForm } from "@/components/pitstop/StorageForm";
import { getStorage } from "@/lib/mdtmsApi";
import type { PitStopStorage } from "@/types/mdtms";

export default function EditStoragePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [storage, setStorage] = useState<PitStopStorage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setError("Storage box not found");
      return;
    }
    getStorage(id)
      .then(setStorage)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load storage"));
  }, [id]);

  return (
    <RoleGuard allow={["pitstop"]}>
      <DashboardShell
        title={storage?.name || "Storage box"}
        subtitle={storage ? storage.company_name : "Loading…"}
      >
        <div className="px-4 pb-4 sm:px-6">
          <Link href="/pitstop" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> My storage
          </Link>
        </div>
        {error ? <p className="px-6 text-sm text-danger">{error}</p> : null}
        {storage ? <StorageForm key={storage.id} storage={storage} onSaved={setStorage} /> : null}
        {!storage && !error ? <div className="mx-6 h-96 rounded-2xl bg-muted animate-pulse" /> : null}
      </DashboardShell>
    </RoleGuard>
  );
}
