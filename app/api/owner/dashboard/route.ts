import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getCurrentMonthKey } from "@/lib/dates";
import { logDbQuery, monthKeyToDate } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const monthDate = monthKeyToDate(getCurrentMonthKey());

    const [yearRec, { data: college }] = await Promise.all([
      resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear),
      supabase
        .from("colleges")
        .select("timezone")
        .eq("id", ctx.collegeId)
        .maybeSingle(),
    ]);

    const tz = college?.timezone || "Asia/Colombo";
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    logDbQuery("owner/dashboard:GET", { collegeId: ctx.collegeId, todayStr });

    const [
      { count: studentsCount },
      { count: teachersCount },
      { count: pendingRequestsCount },
      { data: todaySessions },
      { data: unpaidFees },
      { count: gradesCount },
      { count: subjectsCount },
      { count: classesCount },
      { count: enrolmentsCount },
      { count: slotsCount },
    ] = await Promise.all([
      supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId),
      supabase
        .from("teachers")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId)
        .eq("active", true),
      supabase
        .from("correction_requests")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId)
        .eq("status", "pending"),
      supabase
        .from("sessions")
        .select("id, start_time, end_time, status, classes(name), teachers(full_name)")
        .eq("college_id", ctx.collegeId)
        .eq("session_date", todayStr)
        .order("start_time", { ascending: true }),
      supabase
        .from("fee_records")
        .select("amount")
        .eq("college_id", ctx.collegeId)
        .eq("month", monthDate)
        .eq("status", "unpaid"),
      supabase
        .from("grades")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId)
        .eq("hidden", false),
      supabase
        .from("subjects")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId)
        .eq("hidden", false),
      supabase
        .from("classes")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId),
      supabase
        .from("enrolments")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId),
      supabase
        .from("slots")
        .select("id", { count: "exact", head: true })
        .eq("college_id", ctx.collegeId),
    ]);

    return NextResponse.json({
      yearId: yearRec?.label || null,
      studentsCount: studentsCount ?? 0,
      classesCount: classesCount ?? 0,
      teachersCount: teachersCount ?? 0,
      pendingRequestsCount: pendingRequestsCount ?? 0,
      unpaidFeesCount: (unpaidFees || []).length,
      unpaidFeesTotal: (unpaidFees || []).reduce((s, f) => s + Number(f.amount || 0), 0),
      todaySessions: (todaySessions || []).map((s: any) => ({
        id: s.id,
        className: s.classes?.name || "",
        teacherName: s.teachers?.full_name || "",
        startTime: String(s.start_time).slice(0, 5),
        endTime: String(s.end_time).slice(0, 5),
        status: s.status,
      })),
      onboarding: {
        hasYear: Boolean(yearRec?.id),
        hasGradesAndSubjects: (gradesCount ?? 0) > 0 && (subjectsCount ?? 0) > 0,
        hasTeachers: (teachersCount ?? 0) > 0,
        hasClasses: (classesCount ?? 0) > 0,
        hasEnrolments: (enrolmentsCount ?? 0) > 0,
        hasTimetable: (slotsCount ?? 0) > 0,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load dashboard." }, { status: 500 });
  }
}
