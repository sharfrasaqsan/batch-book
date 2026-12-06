import type { SupabaseClient } from "@supabase/supabase-js";
import { notify, notifyCollegeOwners } from "./db/notifications.ts";
import { computeCollegeAccessState, diffDays } from "./subscriptions.ts";

export interface CollegeCronResult {
  collegeId: string;
  slug: string;
  timezone: string;
  status: "ok" | "error";
  lockedSessions: number;
  generatedFees: number;
  remindersSent: number;
  mondaySummarySent: boolean;
  error?: string;
}

export function getLocalDateParts(now: Date, timezone: string): {
  todayStr: string;
  threeDaysAgoStr: string;
  monthStartStr: string;
  isFirstOfMonth: boolean;
  isMonday: boolean;
} {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = fmt.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  const weekday = parts.find((p) => p.type === "weekday")?.value || "";

  const todayStr = `${year}-${month}-${day}`;
  const d = new Date(`${todayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 3);
  const threeDaysAgoStr = d.toISOString().slice(0, 10);

  return {
    todayStr,
    threeDaysAgoStr,
    monthStartStr: `${year}-${month}-01`,
    isFirstOfMonth: day === "01",
    isMonday: weekday.toLowerCase().startsWith("mon"),
  };
}

export interface CronDeps {
  adminClient: SupabaseClient;
  now?: Date;
  sendNotify?: typeof notify;
  sendNotifyOwners?: typeof notifyCollegeOwners;
}

export async function runDailyCron(deps: CronDeps): Promise<CollegeCronResult[]> {
  const now = deps.now ?? new Date();
  const sendNotify = deps.sendNotify ?? notify;
  const sendNotifyOwners = deps.sendNotifyOwners ?? notifyCollegeOwners;

  const { data: colleges, error: colErr } = await deps.adminClient
    .from("colleges")
    .select("id, name, slug, timezone, status")
    .eq("status", "active");

  if (colErr) {
    throw new Error(`Failed to load active colleges: ${colErr.message}`);
  }

  const { data: settingsRow } = await deps.adminClient
    .from("platform_settings")
    .select("grace_days, reminder_days")
    .eq("id", 1)
    .maybeSingle();

  const graceDays = typeof settingsRow?.grace_days === "number" ? settingsRow.grace_days : 7;
  const reminderDaysList = String(settingsRow?.reminder_days || "7,3,1")
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const results: CollegeCronResult[] = [];
  const expiringSoonList: Array<{ collegeId: string; name: string; daysLeft: number; endDate: string }> = [];

  for (const college of colleges || []) {
    const tz = college.timezone || "Asia/Colombo";
    const entry: CollegeCronResult = {
      collegeId: college.id,
      slug: college.slug,
      timezone: tz,
      status: "ok",
      lockedSessions: 0,
      generatedFees: 0,
      remindersSent: 0,
      mondaySummarySent: false,
    };

    try {
      const local = getLocalDateParts(now, tz);

      // 1. Lock sessions past the 3-day marking window (session_date < threeDaysAgoStr)
      const { data: expiredSessions, error: expErr } = await deps.adminClient
        .from("sessions")
        .update({ status: "not_completed" })
        .eq("college_id", college.id)
        .eq("status", "scheduled")
        .lt("session_date", local.threeDaysAgoStr)
        .select("id");

      if (expErr) throw new Error(expErr.message);
      entry.lockedSessions = (expiredSessions || []).length;

      // 2. On the 1st of the month, generate missing fee records for active academic year
      if (local.isFirstOfMonth) {
        const { data: activeYear } = await deps.adminClient
          .from("academic_years")
          .select("id")
          .eq("college_id", college.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();

        if (activeYear) {
          const { data: classes } = await deps.adminClient
            .from("classes")
            .select("id")
            .eq("college_id", college.id)
            .eq("year_id", activeYear.id);

          for (const cls of classes || []) {
            const [{ data: term }, { data: enrolments }] = await Promise.all([
              deps.adminClient
                .from("class_terms")
                .select("monthly_fee, teacher_share")
                .eq("college_id", college.id)
                .eq("class_id", cls.id)
                .lte("effective_from", local.monthStartStr)
                .order("effective_from", { ascending: false })
                .limit(1)
                .maybeSingle(),
              deps.adminClient
                .from("enrolments")
                .select("student_id")
                .eq("college_id", college.id)
                .eq("class_id", cls.id)
                .lte("joined_month", local.monthStartStr),
            ]);

            if (term && enrolments && enrolments.length > 0) {
              const rows = enrolments.map((e: any) => ({
                college_id: college.id,
                student_id: e.student_id,
                class_id: cls.id,
                month: local.monthStartStr,
                amount: term.monthly_fee,
                teacher_share: term.teacher_share,
                status: "unpaid",
              }));
              const { data: ins } = await deps.adminClient
                .from("fee_records")
                .upsert(rows, {
                  onConflict: "college_id,student_id,class_id,month",
                  ignoreDuplicates: true,
                })
                .select("id");
              entry.generatedFees += (ins || []).length;
            }
          }
        }
      }

      // 3. Teacher reminders: today's unmarked sessions + sessions closing tonight (threeDaysAgoStr)
      const { data: reminderSessions } = await deps.adminClient
        .from("sessions")
        .select("id, session_date, teacher_id, teachers(user_id), classes(name)")
        .eq("college_id", college.id)
        .eq("status", "scheduled")
        .in("session_date", [local.todayStr, local.threeDaysAgoStr]);

      for (const s of (reminderSessions || []) as any[]) {
        const userId = s.teachers?.user_id;
        if (!userId) continue;
        const isFinalDay = s.session_date === local.threeDaysAgoStr;
        await sendNotify(
          userId,
          college.id,
          isFinalDay ? "Final Reminder: Mark Session" : "Session Marking Reminder",
          isFinalDay
            ? `Marking window closes tonight for ${s.classes?.name || "your class"} (${s.session_date}).`
            : `Please mark today's session for ${s.classes?.name || "your class"}.`,
          "/teacher"
        );
        entry.remindersSent++;
      }

      // 4. Monday unpaid fee summary to college owners
      if (local.isMonday) {
        const { data: unpaid } = await deps.adminClient
          .from("fee_records")
          .select("student_id, amount")
          .eq("college_id", college.id)
          .eq("month", local.monthStartStr)
          .eq("status", "unpaid");

        const unpaidCount = (unpaid || []).length;
        const unpaidTotal = (unpaid || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
        if (unpaidCount > 0) {
          await sendNotifyOwners(
            college.id,
            "Weekly Unpaid Fees Summary",
            `${unpaidCount} unpaid monthly fee record(s) totaling LKR ${unpaidTotal.toLocaleString()} for ${local.monthStartStr.slice(0, 7)}.`,
            "/owner/fees"
          );
          entry.mondaySummarySent = true;
        }
      }

      // 5. Subscription reminders (idempotent via subscription_reminder_log)
      const { data: sub } = await deps.adminClient
        .from("subscriptions")
        .select("id, is_complimentary, is_lifetime, trial_ends_on, paid_through")
        .eq("college_id", college.id)
        .maybeSingle();

      if (sub && !sub.is_complimentary && !sub.is_lifetime) {
        const endDate: string | null = sub.paid_through || sub.trial_ends_on || null;
        if (endDate) {
          const access = computeCollegeAccessState({
            collegeStatus: college.status as "active" | "suspended",
            timezone: tz,
            isComplimentary: false,
            trialEndsOn: sub.trial_ends_on,
            paidThrough: sub.paid_through,
            graceDays,
            now,
          });
          const daysUntilEnd = diffDays(local.todayStr, endDate);

          if (daysUntilEnd >= 0 && daysUntilEnd <= 7 && (access.state === "trial" || access.state === "active")) {
            expiringSoonList.push({
              collegeId: college.id,
              name: college.name,
              daysLeft: daysUntilEnd,
              endDate,
            });
          }

          let reminderKey: string | null = null;
          let reminderTitle = "";
          let reminderMsg = "";

          if (daysUntilEnd > 0 && reminderDaysList.includes(daysUntilEnd)) {
            reminderKey = `before_${daysUntilEnd}:${endDate}`;
            reminderTitle = `Subscription Expiring in ${daysUntilEnd} Day${daysUntilEnd === 1 ? "" : "s"}`;
            reminderMsg = `Your college subscription expires on ${endDate}. Please renew to avoid interruption.`;
          } else if (daysUntilEnd === 0) {
            reminderKey = `end_day:${endDate}`;
            reminderTitle = "Subscription Expires Today";
            reminderMsg = `Your college subscription expires today (${endDate}). Please renew from More → Subscription.`;
          } else if (access.state === "grace" && daysUntilEnd === -1) {
            reminderKey = `grace_start:${endDate}`;
            reminderTitle = "Subscription Grace Period Started";
            reminderMsg = `Your subscription expired on ${endDate}. You are in a ${graceDays}-day grace period before access locks.`;
          } else if (access.state === "locked") {
            reminderKey = `locked:${endDate}`;
            reminderTitle = "College Subscription Locked";
            reminderMsg = `Your subscription expired and grace period has ended. Renew in More → Subscription to restore access.`;
          }

          if (reminderKey) {
            const { data: alreadySent } = await deps.adminClient
              .from("subscription_reminder_log")
              .select("id")
              .eq("college_id", college.id)
              .eq("reminder_key", reminderKey)
              .maybeSingle();

            if (!alreadySent) {
              await sendNotifyOwners(
                college.id,
                reminderTitle,
                reminderMsg,
                "/owner/more/subscription"
              );
              await deps.adminClient.from("subscription_reminder_log").insert({
                college_id: college.id,
                reminder_key: reminderKey,
              });
              entry.remindersSent++;
            }
          }
        }
      }

      console.log(
        `[cron/daily] college=${college.slug} status=ok tz=${tz} locked=${entry.lockedSessions} fees=${entry.generatedFees} reminders=${entry.remindersSent} monday=${entry.mondaySummarySent}`
      );
    } catch (err: any) {
      entry.status = "error";
      entry.error = err?.message || "Unknown cron error";
      console.error(
        `[cron/daily] college=${college.slug} status=error tz=${tz} error=${entry.error}`
      );
    }

    results.push(entry);
  }

  // Daily Super Admin digest of colleges expiring within 7 days
  if (expiringSoonList.length > 0) {
    try {
      const todayKey = `super_expiring:${getLocalDateParts(now, "Asia/Colombo").todayStr}`;
      const firstCollegeId = expiringSoonList[0].collegeId;
      const { data: alreadySentDigest } = await deps.adminClient
        .from("subscription_reminder_log")
        .select("id")
        .eq("college_id", firstCollegeId)
        .eq("reminder_key", todayKey)
        .maybeSingle();

      if (!alreadySentDigest) {
        const { data: superAdmins } = await deps.adminClient
          .from("platform_admins")
          .select("user_id");

        const summaryText = expiringSoonList
          .map((c) => `${c.name} (${c.daysLeft}d, ends ${c.endDate})`)
          .join("; ");

        for (const sa of superAdmins || []) {
          await sendNotify(
            sa.user_id,
            firstCollegeId,
            `Expiring Subscriptions (${expiringSoonList.length})`,
            summaryText,
            "/platform/subscriptions"
          );
        }

        await deps.adminClient.from("subscription_reminder_log").insert({
          college_id: firstCollegeId,
          reminder_key: todayKey,
        });
      }
    } catch {
      // Do not fail cron run if digest fails
    }
  }

  await cleanupExpiredPublicRequests(deps.adminClient, now).catch(() => {});

  return results;
}

/**
 * Daily cleanup: removes rejected or abandoned subscription requests (and their
 * uploaded proof files) older than 30 days, plus stale public rate limit rows.
 */
export async function cleanupExpiredPublicRequests(
  adminClient: any,
  now: Date = new Date()
): Promise<{ removedRequests: number; removedFiles: number }> {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // Prune old rate-limit rows
  try {
    await adminClient.from("public_rate_limits").delete().lt("created_at", sevenDaysAgo);
  } catch {}

  const { data: oldRequests } = await adminClient
    .from("audit_log")
    .select("id, after")
    .in("action", ["platform_subscription_request", "platform_owner_payment_claim"])
    .lt("at", thirtyDaysAgo);

  if (!Array.isArray(oldRequests) || oldRequests.length === 0) {
    return { removedRequests: 0, removedFiles: 0 };
  }

  const { data: approvedRows } = await adminClient
    .from("audit_log")
    .select("after")
    .eq("action", "platform_subscription_request_approved");

  const approvedIds = new Set<string>();
  for (const row of approvedRows || []) {
    const rid = (row.after as Record<string, unknown> | null)?.request_id;
    if (typeof rid === "string") approvedIds.add(rid);
  }

  const expired = oldRequests.filter((r: any) => !approvedIds.has(r.id));
  if (expired.length === 0) {
    return { removedRequests: 0, removedFiles: 0 };
  }

  const proofPaths = expired
    .map((r: any) => (r.after as Record<string, unknown> | null)?.proof_path)
    .filter((p: unknown): p is string => typeof p === "string" && p.length > 0);

  let removedFiles = 0;
  if (proofPaths.length > 0 && adminClient.storage?.from) {
    const { error: rmErr } = await adminClient.storage.from("platform-assets").remove(proofPaths);
    if (!rmErr) removedFiles = proofPaths.length;
  }

  const expiredIds = expired.map((r: any) => r.id);
  await adminClient.from("audit_log").delete().in("id", expiredIds);

  return { removedRequests: expiredIds.length, removedFiles };
}
