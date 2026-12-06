import type { SupabaseClient } from "@supabase/supabase-js";

export type AccessState =
  | "trial"
  | "active"
  | "grace"
  | "locked"
  | "suspended"
  | "complimentary";

export type BillingCycle = "monthly" | "yearly";

export interface SubscriptionAccessInput {
  collegeStatus: "active" | "suspended";
  timezone: string;
  isComplimentary: boolean;
  trialEndsOn: string | null;
  paidThrough: string | null;
  graceDays: number;
  now?: Date;
}

export interface SubscriptionAccessResult {
  state: AccessState;
  today: string;
  effectiveEndDate: string | null;
  daysLeft: number | null;
}

/**
 * Returns YYYY-MM-DD in the given IANA timezone.
 */
export function getTodayInTimezone(timezone: string, now: Date = new Date()): string {
  const tz = timezone?.trim() || "Asia/Colombo";
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Signed difference in whole calendar days: (toDateStr - fromDateStr).
 */
export function diffDays(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split("-").map(Number);
  const [y2, m2, d2] = toDateStr.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

function daysInMonthUTC(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

/**
 * Adds `n` whole billing cycles to `anchorDate` (YYYY-MM-DD), clamping month-ends
 * identically to Postgres `anchor_date + make_interval(months/years => n)`.
 * Never accumulates drift because it always computes from `anchorDate`.
 */
export function addCyclesToAnchor(
  anchorDate: string,
  cycle: BillingCycle,
  n: number
): string {
  const [y, m, d] = anchorDate.split("-").map(Number);
  const monthsToAdd = cycle === "yearly" ? n * 12 : n;
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth0 = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInMonthUTC(targetYear, targetMonth0);
  const clampedDay = Math.min(d, maxDay);
  const dt = new Date(Date.UTC(targetYear, targetMonth0, clampedDay));
  return dt.toISOString().slice(0, 10);
}

/**
 * Inclusive end date for `cycles` whole cycles starting at `anchorDate`.
 * Matches SQL `public.compute_subscription_period_to(anchor_date, billing_cycle, cycles)`.
 */
export function computePeriodTo(
  anchorDate: string,
  cycle: BillingCycle,
  cycles: number
): string {
  return addDays(addCyclesToAnchor(anchorDate, cycle, cycles), -1);
}

export interface ComputePaymentPeriodInput {
  currentAnchorDate: string | null;
  currentPaidThrough: string | null;
  billingCycle: BillingCycle;
  paidOn: string;
  today: string;
  periodsCovered: number;
}

export interface ComputePaymentPeriodResult {
  anchorDate: string;
  periodFrom: string;
  periodTo: string;
  currentPeriodStart: string;
  paidThrough: string;
}

/**
 * Computes the new subscription period when recording a manual payment of `k` periods:
 * - If active (`currentPaidThrough >= today`), extends by `k` cycles from `currentPaidThrough`
 *   using `currentAnchorDate` so month-end dates never drift.
 * - If expired (`currentPaidThrough < today` or `null`, including trial-to-paid),
 *   the new period starts on `paidOn` and `anchorDate` moves to `paidOn`.
 */
export function computePaymentPeriod(
  input: ComputePaymentPeriodInput
): ComputePaymentPeriodResult {
  const k = Math.max(1, Math.floor(input.periodsCovered));
  const { currentAnchorDate, currentPaidThrough, billingCycle, paidOn, today } = input;

  if (currentPaidThrough && currentPaidThrough >= today) {
    const anchor = currentAnchorDate || addDays(currentPaidThrough, 1);
    const periodFrom = addDays(currentPaidThrough, 1);

    // Find cycle index `m` corresponding to currentPaidThrough from `anchor`
    let m = 1;
    while (m < 1200 && computePeriodTo(anchor, billingCycle, m) < currentPaidThrough) {
      m += 1;
    }
    const periodTo = computePeriodTo(anchor, billingCycle, m + k);
    return {
      anchorDate: anchor,
      periodFrom,
      periodTo,
      currentPeriodStart: periodFrom,
      paidThrough: periodTo,
    };
  }

  const anchor = paidOn;
  const periodFrom = paidOn;
  const periodTo = computePeriodTo(anchor, billingCycle, k);
  return {
    anchorDate: anchor,
    periodFrom,
    periodTo,
    currentPeriodStart: periodFrom,
    paidThrough: periodTo,
  };
}

/**
 * Computes college access state in TypeScript, matching SQL `public.college_access_state`.
 */
export function computeCollegeAccessState(
  input: SubscriptionAccessInput
): SubscriptionAccessResult {
  const today = getTodayInTimezone(input.timezone, input.now);

  if (input.collegeStatus === "suspended") {
    return { state: "suspended", today, effectiveEndDate: null, daysLeft: null };
  }

  if (input.isComplimentary) {
    return { state: "complimentary", today, effectiveEndDate: null, daysLeft: null };
  }

  if (input.paidThrough && today <= input.paidThrough) {
    return {
      state: "active",
      today,
      effectiveEndDate: input.paidThrough,
      daysLeft: diffDays(today, input.paidThrough),
    };
  }

  if (input.trialEndsOn && today <= input.trialEndsOn) {
    return {
      state: "trial",
      today,
      effectiveEndDate: input.trialEndsOn,
      daysLeft: diffDays(today, input.trialEndsOn),
    };
  }

  const graceAnchor = input.paidThrough || input.trialEndsOn;
  if (graceAnchor) {
    const graceEnd = addDays(graceAnchor, Math.max(0, input.graceDays));
    if (today <= graceEnd) {
      return {
        state: "grace",
        today,
        effectiveEndDate: graceEnd,
        daysLeft: diffDays(today, graceEnd),
      };
    }
  }

  return {
    state: "locked",
    today,
    effectiveEndDate: graceAnchor ?? null,
    daysLeft: graceAnchor ? diffDays(today, graceAnchor) : null,
  };
}

export interface StudentCapacityStatus {
  currentCount: number;
  maxStudents: number | null;
  atOrOverLimit: boolean;
  nearLimit: boolean;
  percent: number | null;
}

export async function checkStudentCapacity(
  adminClient: SupabaseClient,
  collegeId: string
): Promise<StudentCapacityStatus> {
  const [{ data: sub }, { count }] = await Promise.all([
    adminClient
      .from("subscriptions")
      .select("plan_id, plans(max_students)")
      .eq("college_id", collegeId)
      .maybeSingle(),
    adminClient
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("college_id", collegeId),
  ]);

  const currentCount = count ?? 0;
  const planObj = (sub as any)?.plans;
  const maxStudents: number | null =
    planObj && typeof planObj.max_students === "number" ? planObj.max_students : null;

  if (!maxStudents) {
    return {
      currentCount,
      maxStudents: null,
      atOrOverLimit: false,
      nearLimit: false,
      percent: null,
    };
  }

  const percent = Math.round((currentCount / maxStudents) * 100);
  return {
    currentCount,
    maxStudents,
    atOrOverLimit: currentCount >= maxStudents,
    nearLimit: currentCount / maxStudents >= 0.9,
    percent,
  };
}

export type PlanFeatureKey =
  | "monthlyReports"
  | "webPushNotifications"
  | "customBranding"
  | "multiCollege";

export interface PlanEntitlements {
  planName: string;
  monthlyReports: boolean;
  webPushNotifications: boolean;
  customBranding: boolean;
  multiCollege: boolean;
}

export function getPlanEntitlements(
  planName: string | null | undefined,
  isComplimentary = false
): PlanEntitlements {
  const normalized = (planName || "").trim().toLowerCase();
  if (isComplimentary || normalized === "unlimited") {
    return {
      planName: planName || "Unlimited",
      monthlyReports: true,
      webPushNotifications: true,
      customBranding: true,
      multiCollege: true,
    };
  }
  if (normalized === "growth") {
    return {
      planName: planName || "Growth",
      monthlyReports: true,
      webPushNotifications: true,
      customBranding: true,
      multiCollege: false,
    };
  }
  return {
    planName: planName || "Starter",
    monthlyReports: false,
    webPushNotifications: false,
    customBranding: false,
    multiCollege: false,
  };
}

export async function checkCollegeFeature(
  supabaseClient: SupabaseClient,
  collegeId: string,
  feature: PlanFeatureKey
): Promise<{ allowed: boolean; planName: string; requiredPlan: "Growth" | "Unlimited" }> {
  const { data: sub } = await supabaseClient
    .from("subscriptions")
    .select("is_complimentary, plans(name)")
    .eq("college_id", collegeId)
    .maybeSingle();

  // If no subscription row exists (e.g. legacy or isolated unit test), allow by default
  if (!sub) {
    return {
      allowed: true,
      planName: "Standard",
      requiredPlan: feature === "multiCollege" ? "Unlimited" : "Growth",
    };
  }

  const planName = (sub as any)?.plans?.name || "Starter";
  const entitlements = getPlanEntitlements(planName, Boolean(sub.is_complimentary));
  return {
    allowed: entitlements[feature],
    planName: entitlements.planName,
    requiredPlan: feature === "multiCollege" ? "Unlimited" : "Growth",
  };
}
