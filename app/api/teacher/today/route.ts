import { NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getMarkingWindowDetails } from "@/lib/dates";
import { dateToMonthKey, logDbQuery } from "@/lib/db";

function mapSessionRow(s: any) {
  const startTime = String(s.start_time).slice(0, 5);
  const endTime = String(s.end_time).slice(0, 5);
  const window = getMarkingWindowDetails(s.session_date, startTime);
  return {
    id: s.id,
    classId: s.class_id,
    className: s.classes?.name || "",
    grade: s.classes?.grades?.name || "",
    subject: s.classes?.subjects?.name || "",
    date: s.session_date,
    startTime,
    endTime,
    type: s.type,
    status: s.status === "not_completed" ? "notCompleted" : s.status,
    countsForMonth: dateToMonthKey(s.counts_for_month),
    markedAt: s.marked_at,
    locked: window.isPastWindow,
    markingDetails: window,
    markingWindow: window,
  };
}

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    const supabase = await createServerSupabaseClient();
    const { data: college } = await supabase
      .from("colleges")
      .select("timezone")
      .eq("id", ctx.collegeId)
      .maybeSingle();

    const tz = college?.timezone || "Asia/Colombo";
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (!ctx.teacherId) {
      return NextResponse.json({
        today: todayStr,
        date: todayStr,
        teacherName: "Teacher",
        unmarkedUrgent: [],
        todaySessions: [],
        upcomingSessions: [],
      });
    }

    logDbQuery("teacher/today:GET", { collegeId: ctx.collegeId, teacherId: ctx.teacherId, todayStr });

    const sessionSelect =
      "id, class_id, teacher_id, slot_id, session_date, start_time, end_time, type, status, counts_for_month, marked_at, classes(name, grades(name), subjects(name))";

    const [
      { data: teacherRow },
      { data: urgentRows, error: urgentErr },
      { data: todayRows, error: todayErr },
      { data: upcomingRows, error: upcomingErr },
    ] = await Promise.all([
      supabase
        .from("teachers")
        .select("full_name")
        .eq("college_id", ctx.collegeId)
        .eq("id", ctx.teacherId)
        .maybeSingle(),
      supabase
        .from("sessions")
        .select(sessionSelect)
        .eq("college_id", ctx.collegeId)
        .eq("teacher_id", ctx.teacherId)
        .eq("status", "scheduled")
        .lt("session_date", todayStr)
        .order("session_date", { ascending: true })
        .order("start_time", { ascending: true })
        .limit(30),
      supabase
        .from("sessions")
        .select(sessionSelect)
        .eq("college_id", ctx.collegeId)
        .eq("teacher_id", ctx.teacherId)
        .eq("session_date", todayStr)
        .order("start_time", { ascending: true }),
      supabase
        .from("sessions")
        .select(sessionSelect)
        .eq("college_id", ctx.collegeId)
        .eq("teacher_id", ctx.teacherId)
        .eq("status", "scheduled")
        .gt("session_date", todayStr)
        .order("session_date", { ascending: true })
        .order("start_time", { ascending: true })
        .limit(10),
    ]);

    const firstError = urgentErr || todayErr || upcomingErr;
    if (firstError) {
      return NextResponse.json({ error: firstError.message }, { status: 500 });
    }

    return NextResponse.json({
      today: todayStr,
      date: todayStr,
      teacherName: teacherRow?.full_name || "Teacher",
      unmarkedUrgent: (urgentRows || []).map(mapSessionRow),
      todaySessions: (todayRows || []).map(mapSessionRow),
      upcomingSessions: (upcomingRows || []).map(mapSessionRow),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load today's sessions." }, { status: 500 });
  }
}
