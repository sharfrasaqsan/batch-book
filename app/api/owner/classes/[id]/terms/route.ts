import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UpdateClassTermsSchema, validateClassTerms } from "@/lib/classes";
import { dateToMonthKey, monthKeyToDate } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/owner/classes/[id]/terms
 * Creates or updates a terms version effective from a chosen month (YYYY-MM-01).
 * Earlier months remain untouched.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id: classId } = await params;

    const body = await request.json();
    const parsed = UpdateClassTermsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid terms data." },
        { status: 400 }
      );
    }

    const {
      monthlyFee,
      teacherSharePerStudent,
      requiredSessionsPerMonth,
      effectiveFromMonth,
    } = parsed.data;

    const termVal = validateClassTerms(monthlyFee, teacherSharePerStudent);
    if (!termVal.valid) {
      return NextResponse.json({ error: termVal.error }, { status: 400 });
    }

    const { data: cls } = await supabase
      .from("classes")
      .select("id")
      .eq("college_id", ctx.collegeId)
      .eq("id", classId)
      .maybeSingle();

    if (!cls) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const { data: termRow, error } = await supabase
      .from("class_terms")
      .upsert(
        {
          college_id: ctx.collegeId,
          class_id: classId,
          effective_from: monthKeyToDate(effectiveFromMonth),
          monthly_fee: monthlyFee,
          teacher_share: teacherSharePerStudent,
          required_sessions: requiredSessionsPerMonth,
        },
        { onConflict: "college_id,class_id,effective_from" }
      )
      .select("id, effective_from, monthly_fee, teacher_share, required_sessions")
      .single();

    if (error || !termRow) {
      return NextResponse.json(
        { error: error?.message || "Failed to save class terms." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      terms: {
        id: termRow.id,
        effectiveFromMonth: dateToMonthKey(termRow.effective_from),
        monthlyFee: Number(termRow.monthly_fee),
        teacherSharePerStudent: Number(termRow.teacher_share),
        ownerSharePerStudent: Number(termRow.monthly_fee) - Number(termRow.teacher_share),
        requiredSessionsPerMonth: termRow.required_sessions,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save class terms." }, { status: 500 });
  }
}
