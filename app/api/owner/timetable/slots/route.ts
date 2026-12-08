import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CreateSlotSchema } from "@/lib/timetable";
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

    logDbQuery("owner/slots:GET", { collegeId: ctx.collegeId, year: yearRec?.label });

    let query = supabase
      .from("slots")
      .select(
        "id, class_id, weekday, start_time, end_time, valid_from, valid_to, classes!inner(id, name, year_id, teacher_id, grades(name), subjects(name), teachers(full_name))"
      )
      .eq("college_id", ctx.collegeId);

    let classesQuery = supabase
      .from("classes")
      .select("id, name, teacher_id, grades(name), subjects(name), teachers(full_name)")
      .eq("college_id", ctx.collegeId)
      .order("name", { ascending: true });

    if (yearRec) {
      query = query.eq("classes.year_id", yearRec.id);
      classesQuery = classesQuery.eq("year_id", yearRec.id);
    }

    const [{ data, error }, { data: classRows, error: classErr }, { data: collegeRow }] =
      await Promise.all([
        query,
        classesQuery,
        supabase
          .from("colleges")
          .select("room_count")
          .eq("id", ctx.collegeId)
          .maybeSingle(),
      ]);
    if (error || classErr) {
      return NextResponse.json(
        { error: error?.message || classErr?.message || "Failed to load timetable." },
        { status: 500 }
      );
    }

    const slots = (data || []).map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      className: s.classes?.name || "",
      grade: s.classes?.grades?.name || "",
      subject: s.classes?.subjects?.name || "",
      teacherId: s.classes?.teacher_id || "",
      teacherName: s.classes?.teachers?.full_name || "",
      weekday: s.weekday,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      validFrom: s.valid_from,
      validTo: s.valid_to,
    }));

    const classes = (classRows || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      grade: c.grades?.name || "",
      subject: c.subjects?.name || "",
      teacherId: c.teacher_id,
      teacherName: c.teachers?.full_name || "",
    }));

    return NextResponse.json({
      slots,
      classes,
      yearId: yearRec?.label || null,
      roomCount: collegeRow?.room_count ?? 3,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load timetable slots." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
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
