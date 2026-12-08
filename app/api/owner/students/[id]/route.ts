import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UpdateStudentSchema } from "@/lib/students";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { logDbQuery } from "@/lib/db";
import { friendlyDbError } from "@/lib/db/errors";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const requestedYear =
      new URL(request.url).searchParams.get("yearId") ||
      request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);

    logDbQuery("students:GET_ONE", { collegeId: ctx.collegeId, id });

    const { data: student, error } = await supabase
      .from("students")
      .select("*")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (error || !student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    let gradeName = "Not Enrolled";
    if (yearRec) {
      const { data: sy } = await supabase
        .from("student_years")
        .select("grades(name)")
        .eq("college_id", ctx.collegeId)
        .eq("year_id", yearRec.id)
        .eq("student_id", id)
        .maybeSingle();
      if ((sy as any)?.grades?.name) {
        gradeName = (sy as any).grades.name;
      }
    }

    const { data: enrolments } = await supabase
      .from("enrolments")
      .select("class_id, joined_month, classes!inner(id, name, teachers(full_name))")
      .eq("college_id", ctx.collegeId)
      .eq("student_id", id);

    const enrolledClasses = (enrolments || []).map((e: any) => ({
      id: e.classes.id,
      name: e.classes.name,
      teacherName: e.classes.teachers?.full_name || "",
      joinedMonth: e.joined_month,
    }));

    return NextResponse.json({
      student: {
        id: student.id,
        name: student.full_name,
        school: student.school,
        address: student.address,
        guardianName: student.guardian_name,
        guardianPhone: student.guardian_phone,
        studentPhone: student.phone ?? undefined,
        joinedAt: student.joined_at,
        grade: gradeName,
        admissionFee: {
          amount: Number(student.admission_amount ?? 0),
          status:
            student.admission_status === "not_applicable"
              ? "notApplicable"
              : student.admission_status,
          method: student.admission_method ?? undefined,
          paidDate: student.admission_paid_at ?? undefined,
        },
        active: true,
        createdAt: student.created_at,
        updatedAt: student.updated_at,
      },
      enrolledClasses,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load student." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const body = await request.json();
    const parsed = UpdateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid student update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    // Note: joined_at is intentionally omitted AND enforced immutable by DB trigger
    const { data: updated, error } = await supabase
      .from("students")
      .update({
        full_name: d.name.trim(),
        school: d.school?.trim() || "",
        address: d.address?.trim() || "",
        guardian_name: d.guardianName.trim(),
        guardian_phone: d.guardianPhone.trim(),
        phone: d.studentPhone?.trim() || null,
      })
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .select("id, full_name, joined_at")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Student not found." },
        { status: error ? 400 : 404 }
      );
    }

    if (d.grade) {
      const requestedYear =
        body.yearId || request.cookies.get(YEAR_COOKIE_NAME)?.value;
      const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
      if (yearRec) {
        const { data: gradeRow } = await supabase
          .from("grades")
          .select("id")
          .eq("college_id", ctx.collegeId)
          .eq("name", d.grade.trim())
          .maybeSingle();
        if (gradeRow) {
          await supabase.from("student_years").upsert(
            {
              college_id: ctx.collegeId,
              year_id: yearRec.id,
              student_id: id,
              grade_id: gradeRow.id,
              status: "active",
            },
            { onConflict: "college_id,year_id,student_id" }
          );
        }
      }
    }

    return NextResponse.json({ success: true, student: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update student." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  return PUT(request, context);
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const { error } = await supabase
      .from("students")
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
    return NextResponse.json({ error: "Failed to delete student." }, { status: 500 });
  }
}
