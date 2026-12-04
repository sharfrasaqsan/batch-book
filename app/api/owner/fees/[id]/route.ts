import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MarkFeePaidSchema, UpdateFeeAmountSchema } from "@/lib/fees";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;
    const body = await request.json();

    const { data: existing, error: fetchErr } = await supabase
      .from("fee_records")
      .select("id, class_id, month, amount, teacher_share, status, receipt_no, classes(teacher_id)")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Fee record not found." }, { status: 404 });
    }

    // 1. Adjust fee amount / teacher share
    if (body.amount !== undefined || body.teacherShare !== undefined) {
      const parsed = UpdateFeeAmountSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid fee adjustment." },
          { status: 400 }
        );
      }

      const { data: updated, error: updErr } = await supabase
        .from("fee_records")
        .update({
          amount: parsed.data.amount,
          teacher_share: parsed.data.teacherShare,
          note: parsed.data.note,
        })
        .eq("college_id", ctx.collegeId)
        .eq("id", id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      const teacherId = (existing as any).classes?.teacher_id;
      if (teacherId) {
        await supabase.rpc("recalculate_salary", {
          p_college_id: ctx.collegeId,
          p_teacher_id: teacherId,
          p_class_id: existing.class_id,
          p_month: existing.month,
        });
      }

      await supabase.from("audit_log").insert({
        college_id: ctx.collegeId,
        who: ctx.userId,
        action: "adjust_fee",
        before: existing,
        after: updated,
      });

      return NextResponse.json({ success: true, fee: updated });
    }

    // 2. Mark fee paid
    const parsedPay = MarkFeePaidSchema.safeParse(body);
    if (!parsedPay.success) {
      return NextResponse.json(
        { error: parsedPay.error.issues[0]?.message || "Invalid payment payload." },
        { status: 400 }
      );
    }

    const yearScope = String(existing.month).slice(0, 4);
    let receiptNo = parsedPay.data.receiptNo || existing.receipt_no;
    if (!receiptNo) {
      const { data: rpcReceipt, error: rpcErr } = await supabase.rpc("next_counter", {
        p_college_id: ctx.collegeId,
        p_kind: "FEE",
        p_scope: yearScope,
      });
      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      }
      receiptNo = rpcReceipt as string;
    }

    const { data: paidRow, error: payErr } = await supabase
      .from("fee_records")
      .update({
        status: "paid",
        method: parsedPay.data.paymentMethod,
        paid_at: parsedPay.data.paidAt
          ? new Date(parsedPay.data.paidAt).toISOString()
          : new Date().toISOString(),
        receipt_no: receiptNo,
      })
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .select("*")
      .single();

    if (payErr) {
      return NextResponse.json({ error: payErr.message }, { status: 400 });
    }

    await supabase.from("audit_log").insert({
      college_id: ctx.collegeId,
      who: ctx.userId,
      action: "mark_fee_paid",
      before: existing,
      after: paidRow,
    });

    return NextResponse.json({ success: true, receiptNo, fee: paidRow });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update fee record." }, { status: 500 });
  }
}
