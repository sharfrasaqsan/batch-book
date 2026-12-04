import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentMonthKey } from "@/lib/dates";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const monthKey = searchParams.get("month") || getCurrentMonthKey();
    const monthDate = monthKeyToDate(monthKey);

    logDbQuery("owner/salaries:GET", { collegeId: ctx.collegeId, month: monthKey });

    const { data, error } = await supabase
      .from("salary_records")
      .select(
        "id, teacher_id, class_id, month, student_count, amount, required, held, status, invoice_id, teachers(full_name), classes(name), invoices(invoice_no, deposit_date, method)"
      )
      .eq("college_id", ctx.collegeId)
      .eq("month", monthDate)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const records = (data || []).map((r: any) => ({
      id: r.id,
      teacherId: r.teacher_id,
      teacherName: r.teachers?.full_name || "",
      classId: r.class_id,
      className: r.classes?.name || "",
      month: dateToMonthKey(r.month),
      studentCount: r.student_count,
      amount: Number(r.amount),
      requiredSessions: r.required,
      heldSessions: r.held,
      status: r.status === "on_hold" ? "onHold" : r.status,
      isPaid: r.status === "paid",
      invoiceId: r.invoice_id ?? undefined,
      invoiceNo: r.invoices?.invoice_no ?? undefined,
      depositDate: r.invoices?.deposit_date ?? undefined,
      paymentMethod: r.invoices?.method ?? undefined,
    }));

    return NextResponse.json({
      month: monthKey,
      records,
      summary: {
        totalAmount: records.reduce((s, r) => s + r.amount, 0),
        readyAmount: records.filter((r) => r.status === "ready").reduce((s, r) => s + r.amount, 0),
        onHoldAmount: records.filter((r) => r.status === "onHold").reduce((s, r) => s + r.amount, 0),
        paidAmount: records.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0),
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load salaries." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json().catch(() => ({}));
    const monthKey = body.month || getCurrentMonthKey();
    const monthDate = monthKeyToDate(monthKey);

    let classesQuery = supabase
      .from("classes")
      .select("id, teacher_id")
      .eq("college_id", ctx.collegeId);
    if (body.classId) classesQuery = classesQuery.eq("id", body.classId);
    if (body.teacherId) classesQuery = classesQuery.eq("teacher_id", body.teacherId);

    const { data: classes, error } = await classesQuery;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    for (const c of classes || []) {
      await supabase.rpc("recalculate_salary", {
        p_college_id: ctx.collegeId,
        p_teacher_id: c.teacher_id,
        p_class_id: c.id,
        p_month: monthDate,
      });
    }

    return NextResponse.json({
      success: true,
      recalculatedCount: (classes || []).length,
      month: monthKey,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to recalculate salaries." }, { status: 500 });
  }
}
