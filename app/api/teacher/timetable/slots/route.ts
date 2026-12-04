import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CreateSlotSchema } from "@/lib/timetable";
import { formatTimeRange, getWeekdayName } from "@/lib/dates";
import { notifyCollegeOwners } from "@/lib/db/notifications";
import { dateToMonthKey, logDbQuery } from "@/lib/db";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ slots: [], sessions: [] });
    }

    const supabase = await createServerSupabaseClient();
    logDbQuery("teacher/slots:GET", { collegeId: ctx.collegeId, teacherId: ctx.teacherId });

    const [{ data: slotRows, error: slotErr }, { data: sessionRows, error: sessErr }] =
      await Promise.all([
        supabase
          .from("slots")
          .select(
            "id, class_id, weekday, start_time, end_time, valid_from, valid_to, classes!inner(id, name, teacher_id, grades(name), subjects(name))"
          )
          .eq("college_id", ctx.collegeId)
          .eq("classes.teacher_id", ctx.teacherId),
        supabase
          .from("sessions")
          .select(
            "id, class_id, slot_id, session_date, start_time, end_time, type, status, counts_for_month, classes(name)"
          )
          .eq("college_id", ctx.collegeId)
          .eq("teacher_id", ctx.teacherId)
          .order("session_date", { ascending: true })
          .order("start_time", { ascending: true }),
      ]);

    if (slotErr || sessErr) {
      return NextResponse.json(
        { error: slotErr?.message || sessErr?.message || "Failed to load timetable." },
        { status: 500 }
      );
    }

    const slots = (slotRows || []).map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      className: s.classes?.name || "",
      grade: s.classes?.grades?.name || "",
      subject: s.classes?.subjects?.name || "",
      weekday: s.weekday,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      validFrom: s.valid_from,
      validTo: s.valid_to,
    }));

    const sessions = (sessionRows || []).map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      className: s.classes?.name || "",
      slotId: s.slot_id,
      date: s.session_date,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      type: s.type,
      status: s.status,
      countsForMonth: dateToMonthKey(s.counts_for_month),
    }));

    return NextResponse.json({ slots, sessions });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load teacher timetable." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = CreateSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid slot data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const validFrom = d.validFrom || d.specificDate || new Date().toISOString().slice(0, 10);
    const validTo = d.validTo || d.specificDate || validFrom;

    const { data: result, error } = await supabase.rpc("create_slot", {
      p_college_id: ctx.collegeId,
      p_class_id: d.classId,
      p_weekday: d.weekday,
      p_start_time: d.startTime,
      p_end_time: d.endTime,
      p_valid_from: validFrom,
      p_valid_to: validTo,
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

    // Notify college owners when a teacher edits their own timetable (never when owner edits)
    if (ctx.role === "teacher") {
      const { data: cls } = await supabase
        .from("classes")
        .select("name, teachers(full_name)")
        .eq("college_id", ctx.collegeId)
        .eq("id", d.classId)
        .maybeSingle();

      const teacherName = (cls as any)?.teachers?.full_name || "A teacher";
      const className = (cls as any)?.name || "a class";
      const timeStr = `${getWeekdayName(d.weekday)} ${formatTimeRange(d.startTime, d.endTime)}`;
      await notifyCollegeOwners(
        ctx.collegeId,
        "Teacher Added Timetable Slot",
        `${teacherName} added ${className}: ${timeStr}.`,
        "/owner/timetable"
      );
    }

    return NextResponse.json(
      {
        success: true,
        slotId: result.slot_id,
        sessionsCreated: result.sessions_created,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create slot." }, { status: 500 });
  }
}
