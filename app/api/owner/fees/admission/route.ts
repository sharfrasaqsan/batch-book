import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { logDbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);

    logDbQuery("owner/fees/admission:GET", { collegeId: ctx.collegeId });

    const { data, error } = await supabase
      .from("students")
      .select(
        "id, full_name, guardian_name, guardian_phone, joined_at, admission_amount, admission_status, admission_method, admission_paid_at"
      )
      .eq("college_id", ctx.collegeId)
      .order("full_name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const items = (data || []).map((s) => ({
      studentId: s.id,
      studentName: s.full_name,
      guardianName: s.guardian_name,
      guardianPhone: s.guardian_phone,
      joinedAt: s.joined_at,
      amount: Number(s.admission_amount ?? 0),
      status: s.admission_status === "not_applicable" ? "notApplicable" : s.admission_status,
      method: s.admission_method ?? undefined,
      paidDate: s.admission_paid_at ?? undefined,
    }));

    return NextResponse.json({ items, yearId: yearRec?.label || null });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load admission fees." }, { status: 500 });
  }
}
