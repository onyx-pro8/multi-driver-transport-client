"use client";

import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StorageForm } from "@/components/pitstop/StorageForm";

export default function NewStoragePage() {
  return (
    <RoleGuard allow={["pitstop"]}>
      <DashboardShell title="Add a storage box" subtitle="Every field is needed before approval">
        <StorageForm storage={null} />
      </DashboardShell>
    </RoleGuard>
  );
}
