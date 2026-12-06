import { NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import {
  checkStudentCapacity,
  computeCollegeAccessState,
  getPlanEntitlements,
  getPlatformBankDetails,
  type BillingCycle,
} from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"], { allowLockedOrSuspended: true });
    // Locked/suspended colleges have is_member() = false in RLS, so read subscription
    // metadata scoped strictly to ctx.collegeId after owner membership verification.
    const supabase = createAdminSupabaseClient();

    const [{ data: college }, { data: sub }, { data: payments }, { data: settings }, { data: plansRows }, capacity] =
      await Promise.all([
        supabase
          .from("colleges")
          .select("id, name, timezone, status")
          .eq("id", ctx.collegeId)
          .maybeSingle(),
        supabase
          .from("subscriptions")
          .select(
            "id, plan_id, billing_cycle, price, status, is_complimentary, is_lifetime, trial_ends_on, anchor_date, current_period_start, paid_through, cancelled_at, plans(name, max_students)"
          )
          .eq("college_id", ctx.collegeId)
          .maybeSingle(),
        supabase
          .from("subscription_payments")
          .select(
            "id, amount, method, billing_cycle, reference, paid_on, periods_covered, period_from, period_to, receipt_no, is_reversal, note, created_at"
          )
          .eq("college_id", ctx.collegeId)
          .order("created_at", { ascending: false }),
        supabase
          .from("platform_settings")
          .select("business_name, address, phone, email, bank_details, grace_days")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("plans")
          .select("id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students")
          .eq("active", true)
          .order("sort", { ascending: true }),
        checkStudentCapacity(supabase, ctx.collegeId),
      ]);

    const graceDays = typeof settings?.grace_days === "number" ? settings.grace_days : 7;
    const access = computeCollegeAccessState({
      collegeStatus: (college?.status as "active" | "suspended") || "active",
      timezone: college?.timezone || "Asia/Colombo",
      isComplimentary: Boolean(sub?.is_complimentary),
      isLifetime: Boolean(sub?.is_lifetime),
      trialEndsOn: sub?.trial_ends_on ?? null,
      paidThrough: sub?.paid_through ?? null,
      graceDays,
    });

    const planObj = (sub as any)?.plans;

    return NextResponse.json({
      subscription: sub
        ? {
            id: sub.id,
            planId: sub.plan_id,
            planName: planObj?.name || "Standard",
            maxStudents: planObj?.max_students ?? null,
            billingCycle: sub.billing_cycle as BillingCycle,
            price: Number(sub.price),
            status: sub.status,
            isComplimentary: sub.is_complimentary,
            isLifetime: Boolean(sub.is_lifetime),
            trialEndsOn: sub.trial_ends_on,
            paidThrough: sub.paid_through,
            cancelledAt: sub.cancelled_at,
            accessState: access.state,
            effectiveEndDate: access.effectiveEndDate,
            daysLeft: access.daysLeft,
            graceDays,
            features: getPlanEntitlements(planObj?.name, Boolean(sub.is_complimentary)),
          }
        : null,
      capacity,
      platform: {
        businessName: settings?.business_name || "Tutorial College Manager",
        address: settings?.address || "",
        phone: settings?.phone || "",
        email: settings?.email || "",
        bankDetails: getPlatformBankDetails(settings?.bank_details),
      },
      plans: (plansRows || []).map((p) => ({
        id: p.id,
        name: p.name,
        monthlyPrice: Number(p.price_monthly),
        yearlyPrice: Number(p.price_yearly),
        oneTimePrice: p.price_one_time !== null ? Number(p.price_one_time) : null,
        oneTimeTermMonths: p.one_time_term_months ?? null,
        maxStudents: p.max_students,
      })),
      payments: (payments || []).map((pm) => ({
        id: pm.id,
        amount: Number(pm.amount),
        method: pm.method,
        reference: pm.reference,
        paidOn: pm.paid_on,
        periodsCovered: pm.periods_covered,
        periodFrom: pm.period_from,
        periodTo: pm.period_to,
        receiptNo: pm.receipt_no,
        isReversal: pm.is_reversal,
        note: pm.note,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[owner/subscription:GET]", err);
    return NextResponse.json({ error: "Failed to load subscription." }, { status: 500 });
  }
}
