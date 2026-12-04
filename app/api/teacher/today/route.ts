import { NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getMarkingWindowDetails } from "@/lib/dates";
import { dateToMonthKey, logDbQuery } from "@/lib/db";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ sessions: [] });
    }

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

    logDbQuery("teacher/today:GET", { collegeId: ctx.collegeId, teacherId: ctx.teacherId, todayStr });

    const { data, error } = await supabase
      .from("sessions")
      .select(
        "id, class_id, teacher_id, slot_id, session_date, start_time, end_time, type, status, counts_for_month, marked_at, classes(name, grades(name), subjects(name))"
      )
      .eq("college_id", ctx.collegeId)
      .eq("teacher_id", ctx.teacherId)
      .eq("session_date", todayStr)
      .order("start_time", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const sessions = (data || []).map((s: any) => {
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
        status: s.status,
        countsForMonth: dateToMonthKey(s.counts_for_month),
        markedAt: s.marked_at,
        markingWindow: window,
      };
    });

    return NextResponse.json({ sessions, date: todayStr });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load today's sessions." }, { status: 500 });
  }
}
