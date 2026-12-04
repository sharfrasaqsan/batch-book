import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { dateToMonthKey, logDbQuery } from "@/lib/db";

/**
 * GET /api/teacher/classes
 * Returns ONLY the caller teacher's own classes in the active college,
 * with student lists read from the `teacher_class_students` view
 * (excludes admission and fee columns).
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ classes: [] });
    }

    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);

    logDbQuery("teacher/classes:GET", { collegeId: ctx.collegeId, teacherId: ctx.teacherId });

    let classQuery = supabase
      .from("classes")
      .select("id, name, year_id, grades(name), subjects(name)")
      .eq("college_id", ctx.collegeId)
      .eq("teacher_id", ctx.teacherId)
      .order("name", { ascending: true });

    if (yearRec) {
      classQuery = classQuery.eq("year_id", yearRec.id);
    }

    const { data: classRows, error: clsErr } = await classQuery;
    if (clsErr) {
      return NextResponse.json({ error: clsErr.message }, { status: 500 });
    }

    const classIds = (classRows || []).map((c) => c.id);
    const studentsByClass = new Map<string, any[]>();
    const slotsByClass = new Map<string, any[]>();

    if (classIds.length > 0) {
      const [{ data: studentRows }, { data: slotRows }] = await Promise.all([
        supabase
          .from("teacher_class_students")
          .select("class_id, student_id, full_name, school, guardian_name, guardian_phone, joined_month")
          .eq("college_id", ctx.collegeId)
          .in("class_id", classIds),
        supabase
          .from("slots")
          .select("id, class_id, weekday, start_time, end_time, valid_from, valid_to")
          .eq("college_id", ctx.collegeId)
          .in("class_id", classIds),
      ]);

      for (const st of studentRows || []) {
        const list = studentsByClass.get(st.class_id) || [];
        list.push({
          id: st.student_id,
          name: st.full_name,
          school: st.school,
          guardianName: st.guardian_name,
          guardianPhone: st.guardian_phone,
          joinedMonth: dateToMonthKey(st.joined_month),
        });
        studentsByClass.set(st.class_id, list);
      }

      for (const sl of slotRows || []) {
        const list = slotsByClass.get(sl.class_id) || [];
        list.push({
          id: sl.id,
          weekday: sl.weekday,
          startTime: String(sl.start_time).slice(0, 5),
          endTime: String(sl.end_time).slice(0, 5),
          validFrom: sl.valid_from,
          validTo: sl.valid_to,
        });
        slotsByClass.set(sl.class_id, list);
      }
    }

    const classes = (classRows || []).map((c: any) => {
      const students = studentsByClass.get(c.id) || [];
      return {
        id: c.id,
        name: c.name,
        grade: c.grades?.name || "",
        subject: c.subjects?.name || "",
        studentCount: students.length,
        students,
        slots: slotsByClass.get(c.id) || [],
      };
    });

    return NextResponse.json({ classes, yearId: yearRec?.label || null });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load teacher classes." }, { status: 500 });
  }
}
