import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  computePaymentPeriod,
  getTodayInTimezone,
  type BillingCycle,
} from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const RecordPaymentSchema = z.object({
  isReversal: z.literal(false).optional(),
  amount: z.number().nonnegative("Amount must be 0 or greater."),
  method: z.enum(["bank", "cash", "other"]),
  billingCycle: z.enum(["monthly", "yearly", "one_time"]).optional(),
  reference: z.string().trim().optional().default(""),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodsCovered: z.number().int().min(1).max(60).default(1),
  note: z.string().trim().optional().default(""),
});

const ReversePaymentSchema = z.object({
  isReversal: z.literal(true),
  reversesPaymentId: z.string().uuid(),
  note: z.string().trim().min(3, "A reason note is required for a reversing entry."),
  newPaidThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const PostSchema = z.union([ReversePaymentSchema, RecordPaymentSchema]);

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: collegeId } = await params;
    const body = await request.json();
    const parsed = PostSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment payload." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();

    const [{ data: college }, { data: sub }] = await Promise.all([
      admin.from("colleges").select("id, timezone").eq("id", collegeId).maybeSingle(),
      admin
        .from("subscriptions")
        .select("*, plans(one_time_term_months)")
        .eq("college_id", collegeId)
        .maybeSingle(),
    ]);

    if (!college) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }
    if (!sub) {
      return NextResponse.json({ error: "College subscription not found." }, { status: 404 });
    }

    const d = parsed.data;
    const today = getTodayInTimezone(college.timezone || "Asia/Colombo");
    const yearInt = Number(today.slice(0, 4)) || new Date().getFullYear();

    const { data: receiptNo, error: rcptErr } = await admin.rpc(
      "next_platform_receipt_no",
      { p_year: yearInt }
    );
    if (rcptErr || !receiptNo) {
      return NextResponse.json(
        { error: rcptErr?.message || "Failed to generate receipt number." },
        { status: 500 }
      );
    }

    if ("isReversal" in d && d.isReversal) {
      const { data: orig, error: origErr } = await admin
        .from("subscription_payments")
        .select("*")
        .eq("id", d.reversesPaymentId)
        .eq("college_id", collegeId)
        .maybeSingle();

      if (origErr || !orig) {
        return NextResponse.json({ error: "Original payment not found." }, { status: 404 });
      }
      if (orig.is_reversal) {
        return NextResponse.json(
          { error: "Cannot reverse a reversing entry." },
          { status: 400 }
        );
      }

      const { data: revRow, error: revErr } = await admin
        .from("subscription_payments")
        .insert({
          college_id: collegeId,
          subscription_id: sub.id,
          amount: -Math.abs(Number(orig.amount)),
          method: orig.method,
          billing_cycle: orig.billing_cycle ?? sub.billing_cycle,
          reference: orig.reference,
          paid_on: today,
          periods_covered: -Math.abs(Number(orig.periods_covered || 1)),
          period_from: orig.period_from,
          period_to: orig.period_to,
          receipt_no: receiptNo,
          recorded_by: adminUser.email || adminUser.userId,
          is_reversal: true,
          reverses_payment_id: orig.id,
          note: d.note,
        })
        .select("*")
        .single();

      if (revErr || !revRow) {
        return NextResponse.json(
          { error: revErr?.message || "Failed to record reversal." },
          { status: 400 }
        );
      }

      if (d.newPaidThrough !== undefined) {
        await admin
          .from("subscriptions")
          .update({
            paid_through: d.newPaidThrough,
            ...(orig.prev_is_lifetime !== null && orig.prev_is_lifetime !== undefined
              ? { is_lifetime: orig.prev_is_lifetime }
              : { is_lifetime: false }),
          })
          .eq("id", sub.id);
      } else if (orig.prev_billing_cycle || orig.prev_status) {
        await admin
          .from("subscriptions")
          .update({
            billing_cycle: orig.prev_billing_cycle ?? sub.billing_cycle,
            status: orig.prev_status ?? sub.status,
            paid_through: orig.prev_paid_through ?? null,
            is_lifetime: Boolean(orig.prev_is_lifetime),
            price: orig.prev_price !== null && orig.prev_price !== undefined ? Number(orig.prev_price) : sub.price,
            anchor_date: orig.prev_anchor_date ?? null,
            current_period_start: orig.prev_current_period_start ?? null,
            is_complimentary: Boolean(orig.prev_is_complimentary),
          })
          .eq("id", sub.id);
      }

      await admin.from("audit_log").insert({
        college_id: collegeId,
        who: adminUser.userId,
        action: "platform_reverse_subscription_payment",
        after: {
          receipt_no: receiptNo,
          reverses_payment_id: orig.id,
          amount: -Math.abs(Number(orig.amount)),
          note: d.note,
        },
      });

      return NextResponse.json({ success: true, receiptNo, payment: revRow }, { status: 201 });
    }

    // Normal payment recording
    const pay = d as z.infer<typeof RecordPaymentSchema>;
    const effectiveCycle = (pay.billingCycle || sub.billing_cycle || "monthly") as BillingCycle;
    const oneTimeTermMonths: number | null = (sub as any)?.plans?.one_time_term_months ?? null;
    const period = computePaymentPeriod({
      currentAnchorDate: sub.anchor_date,
      currentPaidThrough: sub.paid_through,
      billingCycle: effectiveCycle,
      paidOn: pay.paidOn,
      today,
      periodsCovered: pay.periodsCovered,
      oneTimeTermMonths,
    });

    const { data: paymentRow, error: payErr } = await admin
      .from("subscription_payments")
      .insert({
        college_id: collegeId,
        subscription_id: sub.id,
        amount: pay.amount,
        method: pay.method,
        billing_cycle: effectiveCycle,
        reference: pay.reference,
        paid_on: pay.paidOn,
        periods_covered: pay.periodsCovered,
        period_from: period.periodFrom,
        period_to: period.periodTo,
        receipt_no: receiptNo,
        recorded_by: adminUser.email || adminUser.userId,
        is_reversal: false,
        note: pay.note,
        prev_billing_cycle: sub.billing_cycle,
        prev_status: sub.status,
        prev_paid_through: sub.paid_through,
        prev_is_lifetime: Boolean(sub.is_lifetime),
        prev_price: sub.price,
        prev_anchor_date: sub.anchor_date,
        prev_current_period_start: sub.current_period_start,
        prev_is_complimentary: Boolean(sub.is_complimentary),
      })
      .select("*")
      .single();

    if (payErr || !paymentRow) {
      return NextResponse.json(
        { error: payErr?.message || "Failed to record payment." },
        { status: 400 }
      );
    }

    const nextUnitPrice =
      effectiveCycle === "one_time"
        ? pay.amount
        : Number((pay.amount / Math.max(1, pay.periodsCovered)).toFixed(2));

    const { error: subUpdErr } = await admin
      .from("subscriptions")
      .update({
        billing_cycle: effectiveCycle,
        price: nextUnitPrice,
        status: "active",
        is_complimentary: false,
        is_lifetime: period.isLifetime,
        anchor_date: period.anchorDate,
        current_period_start: period.currentPeriodStart,
        paid_through: period.paidThrough,
        cancelled_at: null,
      })
      .eq("id", sub.id);

    if (subUpdErr) {
      return NextResponse.json({ error: subUpdErr.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: "platform_record_subscription_payment",
      after: {
        receipt_no: receiptNo,
        amount: pay.amount,
        method: pay.method,
        periods_covered: pay.periodsCovered,
        period_from: period.periodFrom,
        period_to: period.periodTo,
      },
    });

    return NextResponse.json(
      {
        success: true,
        receiptNo,
        period,
        payment: paymentRow,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to record payment." }, { status: 500 });
  }
}
