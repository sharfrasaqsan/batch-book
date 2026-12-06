import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getCurrentMonthKey } from "@/lib/dates";
import { checkCollegeFeature } from "@/lib/subscriptions";
import {
  getSupabaseMonthSummaryReport,
  getSupabasePendingFeesReport,
  getSupabaseStudentPaymentsReport,
  getSupabaseTeacherSalaryReport,
} from "@/lib/db/reports";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const featureCheck = await checkCollegeFeature(supabase, ctx.collegeId, "monthlyReports");
    if (!featureCheck.allowed) {
      return NextResponse.json(
        {
          error: `Monthly financial & salary reports require the ${featureCheck.requiredPlan} or Unlimited plan (your current plan: ${featureCheck.planName}).`,
          requiredPlan: featureCheck.requiredPlan,
          upgradeUrl: "/owner/more/subscription",
        },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    const yearLabel = yearRec?.label || new Date().getFullYear().toString();
    const month = searchParams.get("month") || getCurrentMonthKey();
    const type = searchParams.get("type") || "month-summary";

    if (type === "student-payments") {
      return NextResponse.json({
        type,
        data: await getSupabaseStudentPaymentsReport(supabase, ctx.collegeId, yearLabel, month),
      });
    }
    if (type === "pending-fees") {
      return NextResponse.json({
        type,
        data: await getSupabasePendingFeesReport(supabase, ctx.collegeId, yearLabel, month),
      });
    }
    if (type === "teacher-salary") {
      return NextResponse.json({
        type,
        data: await getSupabaseTeacherSalaryReport(supabase, ctx.collegeId, yearLabel, month),
      });
    }
    if (type === "month-summary") {
      return NextResponse.json({
        type,
        data: await getSupabaseMonthSummaryReport(supabase, ctx.collegeId, yearLabel, month),
      });
    }

    const [studentPayments, pendingFees, teacherSalary, monthSummary] = await Promise.all([
      getSupabaseStudentPaymentsReport(supabase, ctx.collegeId, yearLabel, month),
      getSupabasePendingFeesReport(supabase, ctx.collegeId, yearLabel, month),
      getSupabaseTeacherSalaryReport(supabase, ctx.collegeId, yearLabel, month),
      getSupabaseMonthSummaryReport(supabase, ctx.collegeId, yearLabel, month),
    ]);

    return NextResponse.json({
      type: "all",
      data: { studentPayments, pendingFees, teacherSalary, monthSummary },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load report data." }, { status: 500 });
  }
}
