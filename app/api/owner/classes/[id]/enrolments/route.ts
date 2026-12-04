import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BatchEnrollSchema } from "@/lib/classes";
import { dateToMonthKey, monthKeyToDate } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id: classId } = await params;

    const { data, error } = await supabase
      .from("enrolments")
      .select("id, student_id, joined_month, students!inner(id, full_name, school, guardian_phone)")
      .eq("college_id", ctx.collegeId)
      .eq("class_id", classId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const enrolments = (data || []).map((e: any) => ({
      id: e.id,
      studentId: e.student_id,
      studentName: e.students?.full_name || "",
      school: e.students?.school || "",
      guardianPhone: e.students?.guardian_phone || "",
      joinedMonth: dateToMonthKey(e.joined_month),
    }));

    return NextResponse.json({ enrolments });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load enrolments." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id: classId } = await params;

    const body = await request.json();
    const parsed = BatchEnrollSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid enrolment payload." },
        { status: 400 }
      );
    }

    const joinedDate = monthKeyToDate(parsed.data.joinedMonth);
    const rows = parsed.data.studentIds.map((studentId) => ({
      college_id: ctx.collegeId,
      class_id: classId,
      student_id: studentId,
      joined_month: joinedDate,
    }));

    const { data: inserted, error } = await supabase
      .from("enrolments")
      .upsert(rows, { onConflict: "college_id,class_id,student_id", ignoreDuplicates: true })
      .select("id, student_id");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      enrolledCount: (inserted || []).length,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to enrol students." }, { status: 500 });
  }
}
