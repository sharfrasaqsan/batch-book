import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  CreateClassSchema,
  generateClassName,
  validateClassTerms,
} from "@/lib/classes";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";
import { friendlyDbError } from "@/lib/db/errors";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    if (!yearRec) {
      return NextResponse.json({ classes: [] });
    }

    logDbQuery("classes:GET", { collegeId: ctx.collegeId, year: yearRec.label });

    const [{ data: classRows, error }, { data: termsRows }, { data: slotRows }, { data: enrRows }, { data: collegeRow }] =
      await Promise.all([
        supabase
          .from("classes")
          .select("id, name, grade_id, subject_id, teacher_id, grades(name), subjects(name), teachers(full_name)")
          .eq("college_id", ctx.collegeId)
          .eq("year_id", yearRec.id)
          .order("name", { ascending: true }),
        supabase
          .from("class_terms")
          .select("class_id, effective_from, monthly_fee, teacher_share, required_sessions")
          .eq("college_id", ctx.collegeId)
          .order("effective_from", { ascending: false }),
        supabase
          .from("slots")
          .select("id, class_id, weekday, start_time, end_time, valid_from, valid_to")
          .eq("college_id", ctx.collegeId),
        supabase
          .from("enrolments")
          .select("class_id")
          .eq("college_id", ctx.collegeId),
        supabase
          .from("colleges")
          .select("room_count")
          .eq("id", ctx.collegeId)
          .maybeSingle(),
      ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const termsByClass = new Map<string, any[]>();
    for (const t of termsRows || []) {
      const list = termsByClass.get(t.class_id) || [];
      list.push({
        monthlyFee: Number(t.monthly_fee),
        teacherSharePerStudent: Number(t.teacher_share),
        ownerSharePerStudent: Number(t.monthly_fee) - Number(t.teacher_share),
        requiredSessionsPerMonth: t.required_sessions,
        effectiveFromMonth: dateToMonthKey(t.effective_from),
      });
      termsByClass.set(t.class_id, list);
    }

    const slotsByClass = new Map<string, any[]>();
    for (const s of slotRows || []) {
      const list = slotsByClass.get(s.class_id) || [];
      list.push({
        id: s.id,
        classId: s.class_id,
        weekday: s.weekday,
        startTime: String(s.start_time).slice(0, 5),
        endTime: String(s.end_time).slice(0, 5),
        validFrom: s.valid_from,
        validTo: s.valid_to,
      });
      slotsByClass.set(s.class_id, list);
    }

    const countByClass = new Map<string, number>();
    for (const e of enrRows || []) {
      countByClass.set(e.class_id, (countByClass.get(e.class_id) || 0) + 1);
    }

    const classes = (classRows || []).map((c: any) => {
      const history = termsByClass.get(c.id) || [];
      return {
        id: c.id,
        yearId: yearRec.label,
        name: c.name,
        grade: c.grades?.name || "",
        subject: c.subjects?.name || "",
        teacherId: c.teacher_id,
        teacherName: c.teachers?.full_name || "",
        currentTerms: history[0] || null,
        termsHistory: history,
        slots: slotsByClass.get(c.id) || [],
        studentCount: countByClass.get(c.id) || 0,
        active: true,
      };
    });

    return NextResponse.json({ classes, yearId: yearRec.label, roomCount: collegeRow?.room_count ?? 3 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load classes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json();

    const parsed = CreateClassSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid class data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const termCheck = validateClassTerms(d.terms.monthlyFee, d.terms.teacherSharePerStudent);
    if (!termCheck.valid) {
      return NextResponse.json({ error: termCheck.error }, { status: 400 });
    }

    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, d.yearId);
    if (!yearRec) {
      return NextResponse.json({ error: "Academic year not found." }, { status: 400 });
    }

    const [{ data: gradeRow }, { data: subjectRow }, { data: teacherRow }] =
      await Promise.all([
        supabase
          .from("grades")
          .select("id, name")
          .eq("college_id", ctx.collegeId)
          .eq("name", d.grade.trim())
          .maybeSingle(),
        supabase
          .from("subjects")
          .select("id, name")
          .eq("college_id", ctx.collegeId)
          .eq("name", d.subject.trim())
          .maybeSingle(),
        supabase
          .from("teachers")
          .select("id, full_name")
          .eq("college_id", ctx.collegeId)
          .eq("id", d.teacherId)
          .maybeSingle(),
      ]);

    if (!gradeRow) {
      return NextResponse.json({ error: `Grade "${d.grade}" not found.` }, { status: 400 });
    }
    if (!subjectRow) {
      return NextResponse.json({ error: `Subject "${d.subject}" not found.` }, { status: 400 });
    }
    if (!teacherRow) {
      return NextResponse.json({ error: "Teacher not found in this college." }, { status: 400 });
    }

    const className = generateClassName(gradeRow.name, subjectRow.name);

    const { data: createdClass, error: clsErr } = await supabase
      .from("classes")
      .insert({
        college_id: ctx.collegeId,
        year_id: yearRec.id,
        grade_id: gradeRow.id,
        subject_id: subjectRow.id,
        teacher_id: teacherRow.id,
        name: className,
      })
      .select("id, name")
      .single();

    if (clsErr || !createdClass) {
      return NextResponse.json(
        { error: clsErr ? friendlyDbError(clsErr) : "Failed to create class." },
        { status: clsErr?.code === "23505" ? 409 : 400 }
      );
    }

    const { error: termErr } = await supabase.from("class_terms").insert({
      college_id: ctx.collegeId,
      class_id: createdClass.id,
      effective_from: monthKeyToDate(d.terms.effectiveFromMonth),
      monthly_fee: d.terms.monthlyFee,
      teacher_share: d.terms.teacherSharePerStudent,
      required_sessions: d.terms.requiredSessionsPerMonth,
    });

    if (termErr) {
      await supabase
        .from("classes")
        .delete()
        .eq("college_id", ctx.collegeId)
        .eq("id", createdClass.id);
      return NextResponse.json({ error: friendlyDbError(termErr) }, { status: 400 });
    }

    // Create any weekly timetable slots submitted with the class
    if (Array.isArray(d.schedules) && d.schedules.length > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const yearEnd =
        yearRec.label && /^\d{4}$/.test(yearRec.label)
          ? `${yearRec.label}-12-31`
          : `${today.slice(0, 4)}-12-31`;
      const defaultValidTo = yearEnd >= today ? yearEnd : today;

      for (const s of d.schedules) {
        const { data: rpcRes, error: rpcErr } = await supabase.rpc("create_slot", {
          p_college_id: ctx.collegeId,
          p_class_id: createdClass.id,
          p_weekday: s.weekday,
          p_start_time: s.startTime,
          p_end_time: s.endTime,
          p_valid_from: s.validFrom || today,
          p_valid_to: s.validTo || defaultValidTo,
        });
        if (rpcErr || (rpcRes && !rpcRes.ok)) {
          // Roll back created class (cascades class_terms & any slots created so far)
          await supabase
            .from("classes")
            .delete()
            .eq("college_id", ctx.collegeId)
            .eq("id", createdClass.id);
          return NextResponse.json(
            {
              error:
                rpcErr
                  ? friendlyDbError(rpcErr)
                  : rpcRes?.message || "Schedule clash detected.",
            },
            { status: rpcErr ? 400 : 409 }
          );
        }
      }
    }

    return NextResponse.json(
      {
        success: true,
        class: {
          id: createdClass.id,
          name: createdClass.name,
          grade: gradeRow.name,
          subject: subjectRow.name,
          teacherId: teacherRow.id,
          teacherName: teacherRow.full_name,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create class." }, { status: 500 });
  }
}
