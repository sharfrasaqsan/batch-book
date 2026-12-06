import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { computeCollegeAccessState } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const PatchSubscriptionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_plan"),
    planId: z.string().uuid(),
    billingCycle: z.enum(["monthly", "yearly", "one_time"]),
    price: z.number().nonnegative(),
    notes: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("set_trial"),
    trialEndsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    action: z.literal("set_complimentary"),
    isComplimentary: z.boolean(),
  }),
  z.object({
    action: z.literal("adjust_dates"),
    paidThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    trialEndsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    anchorDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    reason: z.string().trim().min(3, "Reason is required for manual date adjustments."),
  }),
  z.object({
    action: z.literal("cancel"),
  }),
  z.object({
    action: z.literal("reactivate"),
  }),
]);

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    await requireSuperAdmin();
    const { id: collegeId } = await params;
    const admin = createAdminSupabaseClient();

    const [{ data: college }, { data: sub }, { data: plans }, { data: payments }, { data: settingsRow }] =
      await Promise.all([
        admin
          .from("colleges")
          .select("id, name, slug, timezone, status")
          .eq("id", collegeId)
          .maybeSingle(),
        admin
          .from("subscriptions")
          .select(
            "id, college_id, plan_id, billing_cycle, price, status, is_complimentary, is_lifetime, trial_ends_on, anchor_date, current_period_start, paid_through, cancelled_at, notes"
          )
          .eq("college_id", collegeId)
          .maybeSingle(),
        admin
          .from("plans")
          .select(
            "id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students, active, sort"
          )
          .order("sort", { ascending: true }),
        admin
          .from("subscription_payments")
          .select(
            "id, amount, method, billing_cycle, reference, paid_on, periods_covered, period_from, period_to, receipt_no, recorded_by, is_reversal, reverses_payment_id, note, created_at"
          )
          .eq("college_id", collegeId)
          .order("created_at", { ascending: false }),
        admin.from("platform_settings").select("grace_days").eq("id", 1).maybeSingle(),
      ]);

    if (!college) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }

    const graceDays = typeof settingsRow?.grace_days === "number" ? settingsRow.grace_days : 7;
    const access = computeCollegeAccessState({
      collegeStatus: college.status as "active" | "suspended",
      timezone: college.timezone || "Asia/Colombo",
      isComplimentary: Boolean(sub?.is_complimentary),
      isLifetime: Boolean(sub?.is_lifetime),
      trialEndsOn: sub?.trial_ends_on ?? null,
      paidThrough: sub?.paid_through ?? null,
      graceDays,
    });

    const plan = (plans || []).find((p) => p.id === sub?.plan_id);

    return NextResponse.json({
      subscription: sub
        ? {
            id: sub.id,
            collegeId: sub.college_id,
            planId: sub.plan_id,
            planName: plan?.name || "Unassigned",
            maxStudents: plan?.max_students ?? null,
            billingCycle: sub.billing_cycle,
            price: Number(sub.price),
            status: sub.status,
            isComplimentary: sub.is_complimentary,
            isLifetime: Boolean(sub.is_lifetime),
            trialEndsOn: sub.trial_ends_on,
            anchorDate: sub.anchor_date,
            currentPeriodStart: sub.current_period_start,
            paidThrough: sub.paid_through,
            cancelledAt: sub.cancelled_at,
            notes: sub.notes,
            accessState: access.state,
            effectiveEndDate: access.effectiveEndDate,
            daysLeft: access.daysLeft,
            graceDays,
          }
        : null,
      plans: (plans || []).map((p) => ({
        id: p.id,
        name: p.name,
        priceMonthly: Number(p.price_monthly),
        priceYearly: Number(p.price_yearly),
        priceOneTime: p.price_one_time !== null ? Number(p.price_one_time) : null,
        oneTimeTermMonths: p.one_time_term_months ?? null,
        maxStudents: p.max_students,
        active: p.active,
      })),
      payments: (payments || []).map((pm) => ({
        id: pm.id,
        amount: Number(pm.amount),
        method: pm.method,
        billingCycle: pm.billing_cycle ?? null,
        reference: pm.reference,
        paidOn: pm.paid_on,
        periodsCovered: pm.periods_covered,
        periodFrom: pm.period_from,
        periodTo: pm.period_to,
        receiptNo: pm.receipt_no,
        recordedBy: pm.recorded_by,
        isReversal: pm.is_reversal,
        reversesPaymentId: pm.reverses_payment_id,
        note: pm.note,
        createdAt: pm.created_at,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load subscription." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: collegeId } = await params;
    const body = await request.json();
    const parsed = PatchSubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid subscription update." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: existing } = await admin
      .from("subscriptions")
      .select("*")
      .eq("college_id", collegeId)
      .maybeSingle();

    const d = parsed.data;
    let updates: Record<string, unknown> = {};
    let auditAction = "platform_update_subscription";
    let auditAfter: Record<string, unknown> = {};

    if (!existing) {
      // Create a subscription row if missing
      const { data: firstPlan } = await admin
        .from("plans")
        .select("id, price_monthly")
        .order("sort", { ascending: true })
        .limit(1)
        .single();
      if (!firstPlan) {
        return NextResponse.json({ error: "No plans configured." }, { status: 400 });
      }
      await admin.from("subscriptions").insert({
        college_id: collegeId,
        plan_id: firstPlan.id,
        billing_cycle: "monthly",
        price: Number(firstPlan.price_monthly),
        status: "trial",
      });
    }

    if (d.action === "update_plan") {
      updates = {
        plan_id: d.planId,
        billing_cycle: d.billingCycle,
        price: d.price,
        ...(d.notes !== undefined ? { notes: d.notes } : {}),
      };
      auditAction = "platform_update_subscription_plan";
      auditAfter = updates;
    } else if (d.action === "set_trial") {
      updates = {
        status: "trial",
        is_complimentary: false,
        trial_ends_on: d.trialEndsOn,
        cancelled_at: null,
      };
      auditAction = "platform_set_trial";
      auditAfter = { trial_ends_on: d.trialEndsOn };
    } else if (d.action === "set_complimentary") {
      updates = {
        is_complimentary: d.isComplimentary,
        ...(d.isComplimentary ? { status: "active", cancelled_at: null } : {}),
      };
      auditAction = d.isComplimentary
        ? "platform_mark_complimentary"
        : "platform_remove_complimentary";
      auditAfter = { is_complimentary: d.isComplimentary };
    } else if (d.action === "adjust_dates") {
      if (d.paidThrough !== undefined) updates.paid_through = d.paidThrough;
      if (d.trialEndsOn !== undefined) updates.trial_ends_on = d.trialEndsOn;
      if (d.anchorDate !== undefined) updates.anchor_date = d.anchorDate;
      auditAction = "platform_adjust_subscription_dates";
      auditAfter = { ...updates, reason: d.reason };
    } else if (d.action === "cancel") {
      // Access continues until paid_through / trial_ends_on
      updates = {
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
      };
      auditAction = "platform_cancel_subscription";
      auditAfter = { cancelled_at: updates.cancelled_at };
    } else if (d.action === "reactivate") {
      updates = {
        status: existing?.paid_through ? "active" : "trial",
        cancelled_at: null,
      };
      auditAction = "platform_reactivate_subscription";
      auditAfter = { status: updates.status };
    }

    const { error: updErr } = await admin
      .from("subscriptions")
      .update(updates)
      .eq("college_id", collegeId);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: auditAction,
      before: existing
        ? {
            plan_id: existing.plan_id,
            billing_cycle: existing.billing_cycle,
            price: existing.price,
            status: existing.status,
            is_complimentary: existing.is_complimentary,
            trial_ends_on: existing.trial_ends_on,
            paid_through: existing.paid_through,
          }
        : null,
      after: auditAfter,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update subscription." }, { status: 500 });
  }
}
