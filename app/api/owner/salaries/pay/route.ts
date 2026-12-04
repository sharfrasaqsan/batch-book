import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PayTeacherSchema } from "@/lib/salary";
import { monthKeyToDate } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = PayTeacherSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: invoice, error } = await supabase.rpc("pay_teacher", {
      p_college_id: ctx.collegeId,
      p_teacher_id: d.teacherId,
      p_month: monthKeyToDate(d.month),
      p_class_ids: d.classIds,
      p_deposit_date: d.depositDate,
      p_method: d.paymentMethod,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      invoice,
      invoiceNo: invoice?.invoice_no,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to process salary payment." }, { status: 500 });
  }
}
