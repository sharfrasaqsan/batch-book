import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { createCollegeWithOwner } from "@/lib/platform";
import {
  computePaymentPeriod,
  getTodayInTimezone,
  type BillingCycle,
} from "@/lib/subscriptions";
import { notify } from "@/lib/db/notifications";
import { buildPlatformNotificationEmail, sendTransactionalEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function slugify(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || `college-${Date.now().toString(36)}`;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: requestId } = await params;
    const admin = createAdminSupabaseClient();

    const { data: logRow, error: logErr } = await admin
      .from("audit_log")
      .select("id, college_id, who, action, after, at")
      .eq("id", requestId)
      .maybeSingle();

    if (logErr || !logRow) {
      return NextResponse.json({ error: "Bank transfer request not found." }, { status: 404 });
    }

    if (
      logRow.action !== "platform_subscription_request" &&
      logRow.action !== "platform_owner_i_have_paid"
    ) {
      return NextResponse.json({ error: "Invalid request type." }, { status: 400 });
    }

    // Prevent duplicate approval
    const { data: existingResolved } = await admin
      .from("audit_log")
      .select("id")
      .in("action", [
        "platform_subscription_request_approved",
        "platform_subscription_request_dismissed",
      ])
      .contains("after", { request_id: requestId })
      .limit(1);

    if (existingResolved && existingResolved.length > 0) {
      return NextResponse.json(
        { error: "This bank transfer request has already been processed." },
        { status: 409 }
      );
    }

    const after = (logRow.after || {}) as Record<string, any>;
    const { data: plans } = await admin
      .from("plans")
      .select("id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, active")
      .eq("active", true);

    let collegeId: string = logRow.college_id || "";
    let collegeName = String(after.college_name || "");
    const billingCycle: BillingCycle =
      after.billing_cycle === "yearly"
        ? "yearly"
        : after.billing_cycle === "one_time"
        ? "one_time"
        : "monthly";

    // Match plan by UUID or name (Starter/Growth/Unlimited)
    const matchedPlan =
      (plans || []).find(
        (p) =>
          (after.plan_id && p.id === after.plan_id) ||
          (after.plan_name && p.name.toLowerCase() === String(after.plan_name).toLowerCase()) ||
          (after.plan_id && p.name.toLowerCase() === String(after.plan_id).toLowerCase())
      ) || (plans || [])[0];

    if (logRow.action === "platform_subscription_request") {
      // New college from /pricing: auto-provision college, owner, and subscription
      const baseSlug = slugify(collegeName || "college");
      const { data: slugClash } = await admin
        .from("colleges")
        .select("id")
        .eq("slug", baseSlug)
        .maybeSingle();
      const finalSlug = slugClash
        ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
        : baseSlug;

      const created = await createCollegeWithOwner(
        admin,
        {
          name: collegeName || "New Tutorial College",
          slug: finalSlug,
          timezone: "Asia/Colombo",
          ownerFullName: String(after.owner_name || "College Owner"),
          ownerEmail: String(after.owner_email || logRow.who),
          planId: matchedPlan?.id,
          billingCycle,
          startMode: "trial",
        },
        adminUser.userId,
        request.nextUrl.origin
      );
      collegeId = created.college.id;
      collegeName = created.college.name;
    }

    if (!collegeId) {
      return NextResponse.json({ error: "Target college could not be resolved." }, { status: 400 });
    }

    const [{ data: college }, { data: sub }] = await Promise.all([
      admin.from("colleges").select("id, name, timezone").eq("id", collegeId).maybeSingle(),
      admin.from("subscriptions").select("*").eq("college_id", collegeId).maybeSingle(),
    ]);

    if (!college || !sub) {
      return NextResponse.json({ error: "College subscription not found." }, { status: 404 });
    }

    // Apply requested plan/cycle/price
    let activeCycle = (sub.billing_cycle || "monthly") as BillingCycle;
    let activePrice = Number(sub.price || 0);
    if (matchedPlan && (logRow.action === "platform_owner_i_have_paid" || billingCycle === "one_time")) {
      const nextCycle = billingCycle;
      const nextPrice =
        nextCycle === "yearly"
          ? Number(matchedPlan.price_yearly)
          : nextCycle === "one_time"
          ? Number(matchedPlan.price_one_time ?? after.amount ?? sub.price)
          : Number(matchedPlan.price_monthly);
      await admin
        .from("subscriptions")
        .update({
          plan_id: matchedPlan.id,
          billing_cycle: nextCycle,
          price: nextPrice,
        })
        .eq("id", sub.id);
      activeCycle = nextCycle;
      activePrice = nextPrice;
    }

    const oneTimeTermMonths: number | null = matchedPlan?.one_time_term_months ?? null;
    const today = getTodayInTimezone(college.timezone || "Asia/Colombo");
    const paidOn =
      typeof after.paid_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(after.paid_on)
        ? after.paid_on
        : today;
    const amount =
      after.amount !== undefined && after.amount !== null && Number(after.amount) > 0
        ? Number(after.amount)
        : activePrice;
    const reference = String(after.reference || "");
    const note = String(after.note || "Approved from bank transfer request");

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

    const period = computePaymentPeriod({
      currentAnchorDate: sub.anchor_date,
      currentPaidThrough: sub.paid_through,
      billingCycle: activeCycle,
      paidOn,
      today,
      periodsCovered: 1,
      oneTimeTermMonths,
    });

    const { error: payErr } = await admin.from("subscription_payments").insert({
      college_id: collegeId,
      subscription_id: sub.id,
      amount,
      method: "bank",
      billing_cycle: activeCycle,
      reference,
      paid_on: paidOn,
      periods_covered: 1,
      period_from: period.periodFrom,
      period_to: period.periodTo,
      receipt_no: receiptNo,
      recorded_by: adminUser.email || adminUser.userId,
      is_reversal: false,
      note,
      prev_billing_cycle: sub.billing_cycle,
      prev_status: sub.status,
      prev_paid_through: sub.paid_through,
      prev_is_lifetime: Boolean(sub.is_lifetime),
      prev_price: sub.price,
      prev_anchor_date: sub.anchor_date,
      prev_current_period_start: sub.current_period_start,
      prev_is_complimentary: Boolean(sub.is_complimentary),
    });

    if (payErr) {
      return NextResponse.json({ error: payErr.message }, { status: 400 });
    }

    await admin
      .from("subscriptions")
      .update({
        billing_cycle: activeCycle,
        price: activeCycle === "one_time" ? amount : activePrice,
        status: "active",
        is_complimentary: false,
        is_lifetime: period.isLifetime,
        anchor_date: period.anchorDate,
        current_period_start: period.currentPeriodStart,
        paid_through: period.paidThrough,
        cancelled_at: null,
      })
      .eq("id", sub.id);

    const validityText = period.isLifetime
      ? "Lifetime access"
      : `Valid until ${period.paidThrough}`;

    // Notify college owners
    const { data: owners } = await admin
      .from("memberships")
      .select("user_id")
      .eq("college_id", collegeId)
      .eq("role", "owner")
      .eq("active", true);

    await Promise.all(
      (owners || []).map((o) =>
        notify(
          o.user_id,
          collegeId,
          "Subscription Payment Approved",
          `Your bank transfer${reference ? ` (${reference})` : ""} has been verified. Receipt ${receiptNo} issued; ${validityText}.`,
          "/owner/more/subscription"
        )
      )
    );

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: "platform_subscription_request_approved",
      after: {
        request_id: requestId,
        receipt_no: receiptNo,
        amount,
        paid_through: period.paidThrough,
        is_lifetime: period.isLifetime,
        college_name: college.name,
      },
    });

    const ownerEmail = String(after.owner_email || "").trim();
    if (ownerEmail && ownerEmail.includes("@")) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
      const approvalEmail = buildPlatformNotificationEmail({
        heading: `Subscription Activated — ${college.name}`,
        subtitle: `Receipt ${receiptNo}`,
        bodyLines: [
          `Your bank transfer${reference ? ` (Ref: <strong>${reference}</strong>)` : ""} of <strong>LKR ${amount.toLocaleString("en-LK")}</strong> has been verified.`,
          `<strong>Plan:</strong> ${matchedPlan?.name || "Active"} (${activeCycle === "one_time" ? "One-time" : activeCycle})`,
          `<strong>Access:</strong> ${validityText}`,
          `<strong>Receipt No:</strong> ${receiptNo}`,
          `You can sign in now to manage your college and download your PDF receipt.`,
        ],
        ctaLabel: "Open Owner Portal",
        ctaUrl: `${siteUrl.replace(/\/$/, "")}/login`,
      });
      await sendTransactionalEmail({
        to: ownerEmail,
        subject: `Subscription Approved (${receiptNo}) — ${college.name}`,
        html: approvalEmail.html,
        text: approvalEmail.text,
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      collegeId,
      collegeName: college.name,
      receiptNo,
      paidThrough: period.paidThrough,
      isLifetime: period.isLifetime,
    });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err?.message || "Failed to approve bank transfer request." },
      { status: 500 }
    );
  }
}
