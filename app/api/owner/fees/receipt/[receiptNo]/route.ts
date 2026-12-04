import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dateToMonthKey } from "@/lib/db";

interface RouteParams {
  params: Promise<{ receiptNo: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { receiptNo } = await params;

    const { data, error } = await supabase
      .from("fee_records")
      .select(
        "id, student_id, class_id, month, amount, method, paid_at, receipt_no, students(full_name, guardian_name, guardian_phone), classes(name)"
      )
      .eq("college_id", ctx.collegeId)
      .eq("receipt_no", receiptNo);

    if (error || !data || data.length === 0) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }

    const items = data.map((r: any) => ({
      id: r.id,
      className: r.classes?.name || "",
      month: dateToMonthKey(r.month),
      amount: Number(r.amount),
    }));

    const first: any = data[0];
    return NextResponse.json({
      receiptNo,
      collegeName: ctx.collegeName,
      studentName: first.students?.full_name || "",
      guardianName: first.students?.guardian_name || "",
      guardianPhone: first.students?.guardian_phone || "",
      method: first.method,
      paidAt: first.paid_at,
      total: items.reduce((s, i) => s + i.amount, 0),
      items,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load receipt." }, { status: 500 });
  }
}
