import { NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { computeCollegeAccessState, getTodayInTimezone } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();
    const now = new Date();
    const todayPlatform = getTodayInTimezone("Asia/Colombo", now);
    const monthStart = `${todayPlatform.slice(0, 7)}-01`;

    const [
      { data: colleges, error: colErr },
      { data: subs, error: subErr },
      { data: plans },
      { data: settingsRow },
      { data: monthPayments },
      { data: reqLogs },
      { data: resolvedLogs },
    ] = await Promise.all([
      admin
        .from("colleges")
        .select("id, name, slug, timezone, status, created_at")
        .order("created_at", { ascending: false }),
      admin
        .from("subscriptions")
        .select(
          "id, college_id, plan_id, billing_cycle, price, status, is_complimentary, is_lifetime, trial_ends_on, anchor_date, current_period_start, paid_through, cancelled_at"
        ),
      admin.from("plans").select("id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students"),
      admin.from("platform_settings").select("grace_days").eq("id", 1).maybeSingle(),
      admin
        .from("subscription_payments")
        .select("amount, billing_cycle, is_reversal")
        .gte("paid_on", monthStart),
      admin
        .from("audit_log")
        .select("id, college_id, who, action, after, at")
        .in("action", ["platform_subscription_request", "platform_owner_i_have_paid"])
        .order("at", { ascending: false })
        .limit(50),
      admin
        .from("audit_log")
        .select("after")
        .in("action", [
          "platform_subscription_request_approved",
          "platform_subscription_request_dismissed",
        ])
        .order("at", { ascending: false })
        .limit(200),
    ]);

    if (colErr || subErr) {
      return NextResponse.json(
        { error: colErr?.message || subErr?.message || "Failed to load subscriptions." },
        { status: 500 }
      );
    }

    const graceDays = typeof settingsRow?.grace_days === "number" ? settingsRow.grace_days : 7;
    const planMap = new Map<string, { id: string; name: string; maxStudents: number | null }>();
    for (const p of plans || []) {
      planMap.set(p.id, { id: p.id, name: p.name, maxStudents: p.max_students });
    }

    const subByCollege = new Map<string, any>();
    for (const s of subs || []) {
      subByCollege.set(s.college_id, s);
    }

    let mrr = 0;
    let expiringIn7Days = 0;
    let graceOrLockedCount = 0;
    let lifetimeCollegesCount = 0;

    const rows = (colleges || []).map((c) => {
      const sub = subByCollege.get(c.id);
      const plan = sub ? planMap.get(sub.plan_id) : undefined;
      const isLifetime = Boolean(sub?.is_lifetime);
      const access = computeCollegeAccessState({
        collegeStatus: c.status as "active" | "suspended",
        timezone: c.timezone || "Asia/Colombo",
        isComplimentary: Boolean(sub?.is_complimentary),
        isLifetime,
        trialEndsOn: sub?.trial_ends_on ?? null,
        paidThrough: sub?.paid_through ?? null,
        graceDays,
        now,
      });

      const price = sub ? Number(sub.price) : 0;
      const cycle = (sub?.billing_cycle || "monthly") as "monthly" | "yearly" | "one_time";

      if (
        sub &&
        !sub.is_complimentary &&
        !isLifetime &&
        cycle !== "one_time" &&
        sub.status !== "cancelled" &&
        (access.state === "active" || access.state === "grace")
      ) {
        mrr += cycle === "yearly" ? price / 12 : price;
      }

      if (isLifetime && access.state === "active") {
        lifetimeCollegesCount += 1;
      }

      if (
        !isLifetime &&
        (access.state === "trial" || access.state === "active") &&
        access.daysLeft !== null &&
        access.daysLeft >= 0 &&
        access.daysLeft <= 7
      ) {
        expiringIn7Days += 1;
      }

      if (access.state === "grace" || access.state === "locked") {
        graceOrLockedCount += 1;
      }

      return {
        collegeId: c.id,
        collegeName: c.name,
        slug: c.slug,
        timezone: c.timezone,
        collegeStatus: c.status,
        subscriptionId: sub?.id ?? null,
        planId: sub?.plan_id ?? null,
        planName: plan?.name || "Unassigned",
        maxStudents: plan?.maxStudents ?? null,
        billingCycle: cycle,
        price,
        subscriptionStatus: sub?.status ?? "trial",
        isComplimentary: Boolean(sub?.is_complimentary),
        isLifetime,
        trialEndsOn: sub?.trial_ends_on ?? null,
        paidThrough: sub?.paid_through ?? null,
        accessState: access.state,
        effectiveEndDate: access.effectiveEndDate,
        daysLeft: access.daysLeft,
      };
    });

    const collectedThisMonth = (monthPayments || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0
    );
    const oneTimeSalesThisMonth = (monthPayments || []).reduce(
      (sum, p) =>
        p.billing_cycle === "one_time" && !p.is_reversal ? sum + Number(p.amount || 0) : sum,
      0
    );

    const resolvedIds = new Set<string>();
    for (const r of resolvedLogs || []) {
      const rid = (r.after as any)?.request_id;
      if (typeof rid === "string") resolvedIds.add(rid);
    }

    const collegeNameMap = new Map<string, string>();
    for (const c of colleges || []) {
      collegeNameMap.set(c.id, c.name);
    }

    const pendingRequests = await Promise.all(
      (reqLogs || [])
        .filter((l) => !resolvedIds.has(l.id))
        .map(async (l) => {
          const after = (l.after || {}) as Record<string, any>;
          let proofUrl: string | null = null;
          if (typeof after.proof_path === "string" && after.proof_path) {
            const { data: signed } = await admin.storage
              .from("platform-assets")
              .createSignedUrl(after.proof_path, 3600);
            proofUrl = signed?.signedUrl ?? null;
          }
          const isNewCollege = l.action === "platform_subscription_request";
          return {
            id: l.id,
            kind: isNewCollege ? ("new_college" as const) : ("existing_owner" as const),
            collegeId: l.college_id || null,
            collegeName:
              after.college_name ||
              (l.college_id ? collegeNameMap.get(l.college_id) || "College" : "College"),
            ownerName: after.owner_name || "",
            ownerEmail: after.owner_email || l.who || "",
            phone: after.phone || "",
            planId: after.plan_id || null,
            planName: after.plan_name || "",
            billingCycle: (after.billing_cycle || "monthly") as "monthly" | "yearly",
            amount: after.amount !== undefined && after.amount !== null ? Number(after.amount) : null,
            paidOn: after.paid_on || l.at.slice(0, 10),
            reference: after.reference || "",
            note: after.note || "",
            proofName: after.proof_name || null,
            proofUrl,
            submittedAt: l.at,
          };
        })
    );

    return NextResponse.json({
      metrics: {
        mrr: Math.round(mrr * 100) / 100,
        collectedThisMonth: Math.round(collectedThisMonth * 100) / 100,
        oneTimeSalesThisMonth: Math.round(oneTimeSalesThisMonth * 100) / 100,
        lifetimeCollegesCount,
        expiringIn7Days,
        graceOrLockedCount,
      },
      subscriptions: rows,
      pendingRequests,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load subscriptions." }, { status: 500 });
  }
}
