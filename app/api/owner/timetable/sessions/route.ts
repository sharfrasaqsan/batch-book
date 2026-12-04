import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DateRegex, TimeRegex } from "@/lib/timetable";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";

const MakeupSessionSchema = z.object({
  classId: z.string().uuid("Valid class ID is required."),
  date: z.string().regex(DateRegex, "Date must be YYYY-MM-DD."),
  startTime: z.string().regex(TimeRegex, "Start time must be HH:mm."),
  endTime: z.string().regex(TimeRegex, "End time must be HH:mm."),
  countsForMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const classId = searchParams.get("classId");

    logDbQuery("owner/sessions:GET", { collegeId: ctx.collegeId, from, to, classId });

    let query = supabase
      .from("sessions")
      .select(
        "id, class_id, teacher_id, slot_id, session_date, start_time, end_time, type, status, counts_for_month, marked_at, classes(name), teachers(full_name)"
      )
      .eq("college_id", ctx.collegeId)
      .order("session_date", { ascending: true })
      .order("start_time", { ascending: true });

    if (from) query = query.gte("session_date", from);
    if (to) query = query.lte("session_date", to);
    if (classId) query = query.eq("class_id", classId);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const sessions = (data || []).map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      className: s.classes?.name || "",
      teacherId: s.teacher_id,
      teacherName: s.teachers?.full_name || "",
      slotId: s.slot_id,
      date: s.session_date,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      type: s.type,
      status: s.status,
      countsForMonth: dateToMonthKey(s.counts_for_month),
      markedAt: s.marked_at,
    }));

    return NextResponse.json({ sessions });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load sessions." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = MakeupSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid make-up session payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: result, error } = await supabase.rpc("create_makeup_session", {
      p_college_id: ctx.collegeId,
      p_class_id: d.classId,
      p_session_date: d.date,
      p_start_time: d.startTime,
      p_end_time: d.endTime,
      p_counts_for_month: d.countsForMonth ? monthKeyToDate(d.countsForMonth) : null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!result?.ok) {
      return NextResponse.json(
        { error: result?.message || "Schedule clash detected.", hasClash: Boolean(result?.clash) },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: true, sessionId: result.session_id },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to schedule make-up session." }, { status: 500 });
  }
}
