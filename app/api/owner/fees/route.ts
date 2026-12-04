import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getCurrentMonthKey } from "@/lib/dates";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const monthKey = searchParams.get("month") || getCurrentMonthKey();
    const monthDate = monthKeyToDate(monthKey);
    const classId = searchParams.get("classId");
    const status = searchParams.get("status");

    logDbQuery("owner/fees:GET", { collegeId: ctx.collegeId, month: monthKey, classId, status });

    let query = supabase
      .from("fee_records")
      .select(
        "id, student_id, class_id, month, amount, teacher_share, status, method, paid_at, receipt_no, note, students!inner(id, full_name, guardian_phone), classes!inner(id, name, grades(name), subjects(name), teachers(full_name))"
      )
      .eq("college_id", ctx.collegeId)
      .eq("month", monthDate)
      .order("created_at", { ascending: true });

    if (classId) query = query.eq("class_id", classId);
    if (status === "paid" || status === "unpaid") query = query.eq("status", status);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const fees = (data || []).map((f: any) => ({
      id: f.id,
      studentId: f.student_id,
      studentName: f.students?.full_name || "",
      guardianPhone: f.students?.guardian_phone || "",
      classId: f.class_id,
      className: f.classes?.name || "",
      grade: f.classes?.grades?.name || "",
      subject: f.classes?.subjects?.name || "",
      teacherName: f.classes?.teachers?.full_name || "",
      month: dateToMonthKey(f.month),
      amount: Number(f.amount),
      teacherShare: Number(f.teacher_share),
      status: f.status,
      paymentMethod: f.method ?? undefined,
      paidAt: f.paid_at ?? undefined,
      receiptNo: f.receipt_no ?? undefined,
      note: f.note ?? undefined,
    }));

    const totalExpected = fees.reduce((s, f) => s + f.amount, 0);
    const totalCollected = fees
      .filter((f) => f.status === "paid")
      .reduce((s, f) => s + f.amount, 0);
    const totalPending = totalExpected - totalCollected;

    return NextResponse.json({
      fees,
      month: monthKey,
      summary: {
        totalExpected,
        totalCollected,
        totalPending,
        paidCount: fees.filter((f) => f.status === "paid").length,
        unpaidCount: fees.filter((f) => f.status === "unpaid").length,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load fee records." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json().catch(() => ({}));

    const monthKey = body.month || getCurrentMonthKey();
    const requestedYear =
      body.yearId || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);

    if (!yearRec) {
      return NextResponse.json({ error: "No active academic year found." }, { status: 400 });
    }

    const { data: createdCount, error } = await supabase.rpc("generate_fee_records", {
      p_college_id: ctx.collegeId,
      p_year_id: yearRec.id,
      p_month: monthKeyToDate(monthKey),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      createdCount: Number(createdCount ?? 0),
      month: monthKey,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate fee records." }, { status: 500 });
  }
}
