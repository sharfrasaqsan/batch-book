import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const BatchMarkPaidSchema = z.object({
  feeIds: z.array(z.string().uuid()).min(1, "Select at least one fee record."),
  paymentMethod: z.enum(["cash", "bank"]),
  paidAt: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = BatchMarkPaidSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid batch payment payload." },
        { status: 400 }
      );
    }

    const { data: rows, error: fetchErr } = await supabase
      .from("fee_records")
      .select("id, month, status")
      .eq("college_id", ctx.collegeId)
      .in("id", parsed.data.feeIds);

    if (fetchErr || !rows || rows.length === 0) {
      return NextResponse.json({ error: "No matching fee records found." }, { status: 404 });
    }

    const unpaidIds = rows.filter((r) => r.status === "unpaid").map((r) => r.id);
    if (unpaidIds.length === 0) {
      return NextResponse.json({ error: "Selected fees are already paid." }, { status: 400 });
    }

    const yearScope = String(rows[0].month).slice(0, 4);
    const { data: receiptNo, error: rpcErr } = await supabase.rpc("next_counter", {
      p_college_id: ctx.collegeId,
      p_kind: "FEE",
      p_scope: yearScope,
    });
    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    const paidAtIso = parsed.data.paidAt
      ? new Date(parsed.data.paidAt).toISOString()
      : new Date().toISOString();

    const { error: updErr } = await supabase
      .from("fee_records")
      .update({
        status: "paid",
        method: parsed.data.paymentMethod,
        paid_at: paidAtIso,
        receipt_no: receiptNo as string,
      })
      .eq("college_id", ctx.collegeId)
      .in("id", unpaidIds);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    await supabase.from("audit_log").insert({
      college_id: ctx.collegeId,
      who: ctx.userId,
      action: "batch_mark_fees_paid",
      after: { feeIds: unpaidIds, receiptNo, method: parsed.data.paymentMethod },
    });

    return NextResponse.json({
      success: true,
      receiptNo,
      updatedCount: unpaidIds.length,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to mark fees paid." }, { status: 500 });
  }
}
