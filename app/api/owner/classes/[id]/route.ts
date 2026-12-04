import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dateToMonthKey, logDbQuery } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    logDbQuery("classes:GET_ONE", { collegeId: ctx.collegeId, id });

    const [{ data: cls, error }, { data: terms }, { data: slots }, { data: enrolments }] =
      await Promise.all([
        supabase
          .from("classes")
          .select("id, name, year_id, grade_id, subject_id, teacher_id, grades(name), subjects(name), teachers(full_name)")
          .eq("college_id", ctx.collegeId)
          .eq("id", id)
          .maybeSingle(),
        supabase
          .from("class_terms")
          .select("id, effective_from, monthly_fee, teacher_share, required_sessions")
          .eq("college_id", ctx.collegeId)
          .eq("class_id", id)
          .order("effective_from", { ascending: false }),
        supabase
          .from("slots")
          .select("id, weekday, start_time, end_time, valid_from, valid_to")
          .eq("college_id", ctx.collegeId)
          .eq("class_id", id),
        supabase
          .from("enrolments")
          .select("student_id, joined_month, students!inner(id, full_name, guardian_phone)")
          .eq("college_id", ctx.collegeId)
          .eq("class_id", id),
      ]);

    if (error || !cls) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const termsHistory = (terms || []).map((t) => ({
      id: t.id,
      effectiveFromMonth: dateToMonthKey(t.effective_from),
      monthlyFee: Number(t.monthly_fee),
      teacherSharePerStudent: Number(t.teacher_share),
      ownerSharePerStudent: Number(t.monthly_fee) - Number(t.teacher_share),
      requiredSessionsPerMonth: t.required_sessions,
    }));

    return NextResponse.json({
      class: {
        id: cls.id,
        name: cls.name,
        grade: (cls as any).grades?.name || "",
        subject: (cls as any).subjects?.name || "",
        teacherId: cls.teacher_id,
        teacherName: (cls as any).teachers?.full_name || "",
        currentTerms: termsHistory[0] || null,
        termsHistory,
        slots: (slots || []).map((s) => ({
          id: s.id,
          weekday: s.weekday,
          startTime: String(s.start_time).slice(0, 5),
          endTime: String(s.end_time).slice(0, 5),
          validFrom: s.valid_from,
          validTo: s.valid_to,
        })),
        enrolments: (enrolments || []).map((e: any) => ({
          studentId: e.student_id,
          studentName: e.students?.full_name || "",
          guardianPhone: e.students?.guardian_phone || "",
          joinedMonth: dateToMonthKey(e.joined_month),
        })),
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load class." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;
    const body = await request.json();

    const updates: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (typeof body.teacherId === "string" && body.teacherId.trim()) {
      updates.teacher_id = body.teacherId.trim();
    }

    const { data: updated, error } = await supabase
      .from("classes")
      .update(updates)
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .select("id, name, teacher_id")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Class not found." },
        { status: error ? 400 : 404 }
      );
    }

    return NextResponse.json({ success: true, class: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update class." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("college_id", ctx.collegeId)
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete class." }, { status: 500 });
  }
}
