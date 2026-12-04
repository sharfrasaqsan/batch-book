import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MarkAdmissionFeeSchema } from "@/lib/fees";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";

interface RouteParams {
  params: Promise<{ studentId: string }>;
}

/**
 * PATCH /api/owner/fees/admission/[studentId]
 * Updates a student's admission fee status (paid, unpaid, or notApplicable).
 * Uses Postgres next_counter('ADM', YYYY) for atomic receipt numbers.
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { studentId } = await params;

    const body = await request.json();
    const parsed = MarkAdmissionFeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid admission fee payload." },
        { status: 400 }
      );
    }

    const { data: beforeRow, error: fetchErr } = await supabase
      .from("students")
      .select("id, admission_amount, admission_status, admission_method, admission_paid_at")
      .eq("college_id", ctx.collegeId)
      .eq("id", studentId)
      .maybeSingle();

    if (fetchErr || !beforeRow) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const { status, amount, method, paidDate, receiptNo } = parsed.data;
    const dbStatus = status === "notApplicable" ? "not_applicable" : status;

    let generatedReceiptNo: string | undefined = receiptNo?.trim() || undefined;
    const updates: Record<string, unknown> = {
      admission_status: dbStatus,
    };

    if (dbStatus === "paid") {
      const requestedYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
      const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
      const yearScope = yearRec?.label || new Date().getFullYear().toString();

      if (!generatedReceiptNo) {
        const { data: rpcReceipt, error: rpcErr } = await supabase.rpc("next_counter", {
          p_college_id: ctx.collegeId,
          p_kind: "ADM",
          p_scope: yearScope,
        });
        if (rpcErr) {
          return NextResponse.json({ error: rpcErr.message }, { status: 400 });
        }
        generatedReceiptNo = rpcReceipt as string;
      }

      updates.admission_amount =
        typeof amount === "number" ? amount : Number(beforeRow.admission_amount || 2500);
      updates.admission_method = method || "cash";
      updates.admission_paid_at = paidDate
        ? new Date(paidDate).toISOString()
        : new Date().toISOString();
    } else if (dbStatus === "not_applicable") {
      updates.admission_amount = 0;
      updates.admission_method = null;
      updates.admission_paid_at = null;
    } else {
      updates.admission_amount =
        typeof amount === "number" ? amount : Number(beforeRow.admission_amount || 0);
      updates.admission_method = null;
      updates.admission_paid_at = null;
    }

    const { data: updated, error: updErr } = await supabase
      .from("students")
      .update(updates)
      .eq("college_id", ctx.collegeId)
      .eq("id", studentId)
      .select("id, admission_amount, admission_status, admission_method, admission_paid_at")
      .single();

    if (updErr || !updated) {
      return NextResponse.json(
        { error: updErr?.message || "Failed to update admission fee." },
        { status: 400 }
      );
    }

    await supabase.from("audit_log").insert({
      college_id: ctx.collegeId,
      who: ctx.userId,
      action: "update_admission_fee",
      before: beforeRow,
      after: { ...updated, receiptNo: generatedReceiptNo },
    });

    return NextResponse.json({
      success: true,
      admissionFee: {
        amount: Number(updated.admission_amount ?? 0),
        status:
          updated.admission_status === "not_applicable"
            ? "notApplicable"
            : updated.admission_status,
        method: updated.admission_method ?? undefined,
        paidDate: updated.admission_paid_at ?? undefined,
        receiptNo: generatedReceiptNo,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update admission fee." }, { status: 500 });
  }
}
