import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";

/**
 * GET /api/teacher/salaries
 * Returns ONLY the caller teacher's own salary_records and invoices.
 * Never queries fee_records.
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ salaries: [], invoices: [] });
    }

    const supabase = await createServerSupabaseClient();
    const monthParam = new URL(request.url).searchParams.get("month");

    logDbQuery("teacher/salaries:GET", { collegeId: ctx.collegeId, teacherId: ctx.teacherId, month: monthParam });

    let salQuery = supabase
      .from("salary_records")
      .select(
        "id, class_id, month, student_count, amount, required, held, status, invoice_id, classes(name), invoices(invoice_no, deposit_date, method)"
      )
      .eq("college_id", ctx.collegeId)
      .eq("teacher_id", ctx.teacherId)
      .order("month", { ascending: false });

    if (monthParam) {
      salQuery = salQuery.eq("month", monthKeyToDate(monthParam));
    }

    let invQuery = supabase
      .from("invoices")
      .select("id, invoice_no, month, total, deposit_date, method, created_at")
      .eq("college_id", ctx.collegeId)
      .eq("teacher_id", ctx.teacherId)
      .order("created_at", { ascending: false });

    if (monthParam) {
      invQuery = invQuery.eq("month", monthKeyToDate(monthParam));
    }

    const [{ data: salRows, error: sErr }, { data: invRows, error: iErr }] =
      await Promise.all([salQuery, invQuery]);

    if (sErr || iErr) {
      return NextResponse.json(
        { error: sErr?.message || iErr?.message || "Failed to load salaries." },
        { status: 500 }
      );
    }

    const salaries = (salRows || []).map((r: any) => ({
      id: r.id,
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
    }));

    const invoices = (invRows || []).map((inv) => ({
      id: inv.id,
      invoiceNo: inv.invoice_no,
      month: dateToMonthKey(inv.month),
      total: Number(inv.total),
      depositDate: inv.deposit_date,
      method: inv.method,
      createdAt: inv.created_at,
    }));

    return NextResponse.json({ salaries, invoices });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load teacher salaries." }, { status: 500 });
  }
}
