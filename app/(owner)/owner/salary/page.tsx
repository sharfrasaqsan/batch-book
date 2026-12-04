import React from "react";
import { cookies } from "next/headers";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { OwnerSalaryClientView } from "@/components/salary/OwnerSalaryClientView";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { resolveActiveYearId } from "@/lib/active-year";

export default async function OwnerSalaryPage() {
  const cookieStore = await cookies();
  let selectedYear: string | null = null;
  try {
    selectedYear = await resolveActiveYearId(cookieStore.get(YEAR_COOKIE_NAME)?.value);
  } catch {
    selectedYear = null;
  }

  if (!selectedYear) {
    return (
      <OwnerShell pageTitle="Select an Academic Year" maxWidth="wide">
        <EmptyState
          title="Select an academic year"
          description="No active academic year was found. Please create or select an academic year to continue."
        />
      </OwnerShell>
    );
  }

  return (
    <OwnerShell pageTitle={`Teacher Salaries (${selectedYear})`} maxWidth="wide">
      <PageHeader
        title={`Teacher Salaries (${selectedYear})`}
        subtitle={`Session progress, monthly teacher share calculations, and salary payment invoices for ${selectedYear}`}
      />
      <OwnerSalaryClientView initialYearId={selectedYear} />
    </OwnerShell>
  );
}
