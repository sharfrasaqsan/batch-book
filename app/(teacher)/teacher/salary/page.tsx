import React from "react";
import { cookies } from "next/headers";
import { TeacherShell } from "@/components/layout/TeacherShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { TeacherSalaryClientView } from "@/components/salary/TeacherSalaryClientView";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { resolveActiveYearId } from "@/lib/active-year";

export default async function TeacherSalaryPage() {
  const cookieStore = await cookies();
  let selectedYear: string | null = null;
  try {
    selectedYear = await resolveActiveYearId(cookieStore.get(YEAR_COOKIE_NAME)?.value);
  } catch {
    selectedYear = null;
  }

  if (!selectedYear) {
    return (
      <TeacherShell pageTitle="Select an Academic Year" maxWidth="wide">
        <EmptyState
          title="Select an academic year"
          description="No active academic year was found. Please contact the college owner to configure an active year."
        />
      </TeacherShell>
    );
  }

  return (
    <TeacherShell pageTitle={`My Salaries (${selectedYear})`} maxWidth="wide">
      <PageHeader
        title="Salary & Invoices"
        subtitle={`Session progress toward monthly payout targets and payment invoices for ${selectedYear}`}
      />
      <TeacherSalaryClientView initialYearId={selectedYear} />
    </TeacherShell>
  );
}
