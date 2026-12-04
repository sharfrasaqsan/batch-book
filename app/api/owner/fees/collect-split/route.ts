import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const CollectSplitSchema = z.object({
  studentId: z.string().uuid(),
  feeIds: z.array(z.string().uuid()).default([]),
  includeAdmission: z.boolean().default(false),
  admissionAmount: z.number().min(0).optional(),
  paymentMethod: z.enum(["cash", "bank"]),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = CollectSplitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment payload." },
        { status: 400 }
      );
    }

    const { studentId, feeIds, includeAdmission, admissionAmount, paymentMethod } = parsed.data;
    if (feeIds.length === 0 && !includeAdmission) {
      return NextResponse.json(
        { error: "Select at least one monthly fee or admission fee to collect." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const yearScope = nowIso.slice(0, 4);
    let feeReceiptNo: string | null = null;
    let admissionReceiptNo: string | null = null;

    if (feeIds.length > 0) {
      const { data: rc, error: rpcErr } = await supabase.rpc("next_counter", {
        p_college_id: ctx.collegeId,
        p_kind: "FEE",
        p_scope: yearScope,
      });
      if (rpcErr) return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      feeReceiptNo = rc as string;

      const { error: updErr } = await supabase
        .from("fee_records")
        .update({
          status: "paid",
          method: paymentMethod,
          paid_at: nowIso,
          receipt_no: feeReceiptNo,
        })
        .eq("college_id", ctx.collegeId)
        .eq("student_id", studentId)
        .eq("status", "unpaid")
        .in("id", feeIds);

      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    if (includeAdmission) {
      const { data: rc, error: rpcErr } = await supabase.rpc("next_counter", {
        p_college_id: ctx.collegeId,
        p_kind: "ADM",
        p_scope: yearScope,
      });
      if (rpcErr) return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      admissionReceiptNo = rc as string;

      const admUpdate: Record<string, unknown> = {
        admission_status: "paid",
        admission_method: paymentMethod,
        admission_paid_at: nowIso,
      };
      if (admissionAmount !== undefined) {
        admUpdate.admission_amount = admissionAmount;
      }

      const { error: admErr } = await supabase
        .from("students")
        .update(admUpdate)
        .eq("college_id", ctx.collegeId)
        .eq("id", studentId);

      if (admErr) return NextResponse.json({ error: admErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      receiptNo: feeReceiptNo || admissionReceiptNo,
      feeReceiptNo,
      admissionReceiptNo,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to collect payment." }, { status: 500 });
  }
}
