import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { generateClassName, validateClassTerms } from "@/lib/classes";
import { getCurrentMonthKey } from "@/lib/dates";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";
import { friendlyDbError } from "@/lib/db/errors";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    logDbQuery("classes:GET_ONE", { collegeId: ctx.collegeId, id });

    const monthKey = getCurrentMonthKey();
    const monthStart = monthKeyToDate(monthKey);
    const nextMonthDate = new Date(`${monthStart}T00:00:00Z`);
    nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
    const monthEndExclusive = nextMonthDate.toISOString().slice(0, 10);

    const [
      { data: cls, error },
      { data: terms },
      { data: slots },
      { data: enrolments },
      { data: monthSessions },
    ] = await Promise.all([
      supabase
        .from("classes")
        .select(
          "id, name, year_id, grade_id, subject_id, teacher_id, academic_years(label), grades(name), subjects(name), teachers(full_name)"
        )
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
        .select("id, student_id, joined_month, students!inner(id, full_name, guardian_phone)")
        .eq("college_id", ctx.collegeId)
        .eq("class_id", id),
      supabase
        .from("sessions")
        .select("id, status")
        .eq("college_id", ctx.collegeId)
        .eq("class_id", id)
        .gte("session_date", monthStart)
        .lt("session_date", monthEndExclusive),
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

    const mappedSlots = (slots || []).map((s) => ({
      id: s.id,
      weekday: s.weekday,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      validFrom: s.valid_from,
      validTo: s.valid_to,
    }));

    const enrolledStudents = (enrolments || []).map((e: any) => ({
      id: e.id || e.student_id,
      studentId: e.student_id,
      studentName: e.students?.full_name || "",
      guardianPhone: e.students?.guardian_phone || "",
      joinedMonth: dateToMonthKey(e.joined_month),
    }));

    const yearLabel = (cls as any).academic_years?.label || cls.year_id;
    const heldSessions = (monthSessions || []).filter((s) => s.status === "held").length;
    const requiredSessions = termsHistory[0]?.requiredSessionsPerMonth ?? 8;

    const classPayload = {
      id: cls.id,
      yearId: yearLabel,
      name: cls.name,
      grade: (cls as any).grades?.name || "",
      subject: (cls as any).subjects?.name || "",
      teacherId: cls.teacher_id,
      teacherName: (cls as any).teachers?.full_name || "",
      currentTerms: termsHistory[0] || null,
      termsHistory,
      slots: mappedSlots,
      enrolments: enrolledStudents,
    };

    return NextResponse.json({
      class: classPayload,
      classItem: classPayload,
      enrolledStudents,
      sessionProgress: {
        month: monthKey,
        heldSessions,
        requiredSessions,
        status: heldSessions >= requiredSessions ? "ready" : "on_hold",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load class." }, { status: 500 });
  }
}

async function handleUpdateClass(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;
    const body = await request.json();

    const { data: existingCls, error: fetchErr } = await supabase
      .from("classes")
      .select("id, name, year_id, grade_id, subject_id, teacher_id, academic_years(label)")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existingCls) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    let nextGradeName = typeof body.grade === "string" ? body.grade.trim() : "";
    let nextSubjectName = typeof body.subject === "string" ? body.subject.trim() : "";

    if (nextGradeName) {
      const { data: gradeRow } = await supabase
        .from("grades")
        .select("id, name")
        .eq("college_id", ctx.collegeId)
        .eq("name", nextGradeName)
        .maybeSingle();
      if (!gradeRow) {
        return NextResponse.json({ error: `Grade "${nextGradeName}" not found.` }, { status: 400 });
      }
      updates.grade_id = gradeRow.id;
      nextGradeName = gradeRow.name;
    }

    if (nextSubjectName) {
      const { data: subjectRow } = await supabase
        .from("subjects")
        .select("id, name")
        .eq("college_id", ctx.collegeId)
        .eq("name", nextSubjectName)
        .maybeSingle();
      if (!subjectRow) {
        return NextResponse.json({ error: `Subject "${nextSubjectName}" not found.` }, { status: 400 });
      }
      updates.subject_id = subjectRow.id;
      nextSubjectName = subjectRow.name;
    }

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    } else if (nextGradeName && nextSubjectName) {
      updates.name = generateClassName(nextGradeName, nextSubjectName);
    }

    if (typeof body.teacherId === "string" && body.teacherId.trim()) {
      updates.teacher_id = body.teacherId.trim();
    }

    if (Object.keys(updates).length > 0) {
      const { error: updErr } = await supabase
        .from("classes")
        .update(updates)
        .eq("college_id", ctx.collegeId)
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({ error: friendlyDbError(updErr) }, { status: 400 });
      }
    }

    // Update / upsert terms if provided
    if (body.terms && typeof body.terms === "object") {
      const monthlyFee = Number(body.terms.monthlyFee);
      const teacherShare = Number(body.terms.teacherSharePerStudent);
      const requiredSessions = Number(body.terms.requiredSessionsPerMonth) || 8;
      const effectiveFromMonth =
        typeof body.terms.effectiveFromMonth === "string" && body.terms.effectiveFromMonth.trim()
          ? body.terms.effectiveFromMonth.trim()
          : getCurrentMonthKey();

      const termCheck = validateClassTerms(monthlyFee, teacherShare);
      if (!termCheck.valid) {
        return NextResponse.json({ error: termCheck.error }, { status: 400 });
      }

      const { error: termErr } = await supabase.from("class_terms").upsert(
        {
          college_id: ctx.collegeId,
          class_id: id,
          effective_from: monthKeyToDate(effectiveFromMonth),
          monthly_fee: monthlyFee,
          teacher_share: teacherShare,
          required_sessions: requiredSessions,
        },
        { onConflict: "college_id,class_id,effective_from" }
      );
      if (termErr) {
        return NextResponse.json({ error: friendlyDbError(termErr) }, { status: 400 });
      }
    }

    // Sync weekly timetable slots if `schedules` is provided
    if (Array.isArray(body.schedules)) {
      const today = new Date().toISOString().slice(0, 10);
      const yearLabel = (existingCls as any).academic_years?.label;
      const yearEnd =
        yearLabel && /^\d{4}$/.test(yearLabel) ? `${yearLabel}-12-31` : `${today.slice(0, 4)}-12-31`;
      const defaultValidTo = yearEnd >= today ? yearEnd : today;

      const { data: existingSlots } = await supabase
        .from("slots")
        .select("id, valid_from, valid_to")
        .eq("college_id", ctx.collegeId)
        .eq("class_id", id);

      const existingById = new Map<string, { valid_from: string; valid_to: string }>();
      for (const s of existingSlots || []) {
        existingById.set(s.id, { valid_from: s.valid_from, valid_to: s.valid_to });
      }

      const incomingIds = new Set<string>(
        body.schedules
          .map((s: any) => (typeof s?.id === "string" ? s.id : ""))
          .filter(Boolean)
      );

      // Delete removed slots (and future scheduled sessions)
      for (const oldId of existingById.keys()) {
        if (!incomingIds.has(oldId)) {
          await supabase
            .from("sessions")
            .delete()
            .eq("college_id", ctx.collegeId)
            .eq("slot_id", oldId)
            .eq("status", "scheduled")
            .gte("session_date", today);
          await supabase
            .from("slots")
            .delete()
            .eq("college_id", ctx.collegeId)
            .eq("id", oldId);
        }
      }

      // Create or update remaining slots via RPC
      for (const s of body.schedules) {
        const weekday = Number(s.weekday);
        const startTime = String(s.startTime || "");
        const endTime = String(s.endTime || "");
        if (!startTime || !endTime) continue;

        if (typeof s.id === "string" && existingById.has(s.id)) {
          const old = existingById.get(s.id)!;
          const { data: rpcRes, error: rpcErr } = await supabase.rpc("update_slot", {
            p_college_id: ctx.collegeId,
            p_slot_id: s.id,
            p_weekday: weekday,
            p_start_time: startTime,
            p_end_time: endTime,
            p_valid_from: old.valid_from || today,
            p_valid_to: old.valid_to || defaultValidTo,
          });
          if (rpcErr || (rpcRes && !rpcRes.ok)) {
            return NextResponse.json(
              { error: rpcErr?.message || rpcRes?.message || "Schedule clash detected." },
              { status: rpcErr ? 400 : 409 }
            );
          }
        } else {
          const { data: rpcRes, error: rpcErr } = await supabase.rpc("create_slot", {
            p_college_id: ctx.collegeId,
            p_class_id: id,
            p_weekday: weekday,
            p_start_time: startTime,
            p_end_time: endTime,
            p_valid_from: today,
            p_valid_to: defaultValidTo,
          });
          if (rpcErr || (rpcRes && !rpcRes.ok)) {
            return NextResponse.json(
              { error: rpcErr?.message || rpcRes?.message || "Schedule clash detected." },
              { status: rpcErr ? 400 : 409 }
            );
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: "Class updated successfully.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update class." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: RouteParams) {
  return handleUpdateClass(request, context);
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  return handleUpdateClass(request, context);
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
      return NextResponse.json(
        { error: friendlyDbError(error) },
        { status: error.code === "23503" ? 409 : 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete class." }, { status: 500 });
  }
}
