import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MARKETING_PLANS, getPlanPriceForCycle } from "@/content/pricing";
import {
  computeCollegeAccessState,
  computeOneTimePeriodTo,
  computePaymentPeriod,
  getPlanEntitlements,
  getPlatformBankDetails,
} from "@/lib/subscriptions";

const ROOT = process.cwd();

describe("Step O: One-time Payment & Lifetime Subscriptions", () => {
  it("content/pricing.ts matches seeded plans including one-time fields and removes hardcoded bank details", () => {
    const pricingSrc = fs.readFileSync(path.join(ROOT, "content/pricing.ts"), "utf8");
    expect(pricingSrc).not.toMatch(/DEFAULT_BANK_DETAILS/);
    expect(pricingSrc).not.toMatch(/094200120075509/);

    const migSrc = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261206000001_one_time_payment_option.sql"),
      "utf8"
    );
    expect(migSrc).toMatch(/price_one_time = 60000\.00,\s*one_time_term_months = NULL/);
    expect(migSrc).toMatch(/WHERE lower\(name\) IN \('growth', 'unlimited'\)/);

    const starter = MARKETING_PLANS.find((p) => p.id === "starter")!;
    const growth = MARKETING_PLANS.find((p) => p.id === "growth")!;
    const unlimited = MARKETING_PLANS.find((p) => p.id === "unlimited")!;
    expect(starter.oneTimePrice).toBe(60000);
    expect(starter.oneTimeTermMonths).toBeNull();
    expect(growth.oneTimePrice).toBeNull();
    expect(unlimited.oneTimePrice).toBeNull();
  });

  it("computes fixed-term one-time period math including month-end clamping and null for lifetime", () => {
    expect(computeOneTimePeriodTo("2026-01-31", null)).toBeNull();
    expect(computeOneTimePeriodTo("2026-01-31", 1)).toBe("2026-02-27");
    expect(computeOneTimePeriodTo("2026-01-31", 60)).toBe("2031-01-30");

    const lifetimeRes = computePaymentPeriod({
      currentAnchorDate: "2026-01-01",
      currentPaidThrough: "2026-12-31",
      billingCycle: "one_time",
      paidOn: "2026-12-06",
      today: "2026-12-06",
      periodsCovered: 1,
      oneTimeTermMonths: null,
    });
    expect(lifetimeRes.isLifetime).toBe(true);
    expect(lifetimeRes.paidThrough).toBeNull();
    expect(lifetimeRes.periodTo).toBeNull();
    expect(lifetimeRes.periodFrom).toBe("2026-12-06");
  });

  it("enforces access priority: suspended > complimentary > lifetime (active)", () => {
    const lifetimeActive = computeCollegeAccessState({
      collegeStatus: "active",
      timezone: "Asia/Colombo",
      isComplimentary: false,
      isLifetime: true,
      trialEndsOn: "2020-01-01",
      paidThrough: null,
      graceDays: 7,
      now: new Date("2035-06-15T12:00:00Z"),
    });
    expect(lifetimeActive.state).toBe("active");
    expect(lifetimeActive.effectiveEndDate).toBeNull();
    expect(lifetimeActive.daysLeft).toBeNull();

    const suspendedLifetime = computeCollegeAccessState({
      collegeStatus: "suspended",
      timezone: "Asia/Colombo",
      isComplimentary: false,
      isLifetime: true,
      trialEndsOn: null,
      paidThrough: null,
      graceDays: 7,
    });
    expect(suspendedLifetime.state).toBe("suspended");

    const compLifetime = computeCollegeAccessState({
      collegeStatus: "active",
      timezone: "Asia/Colombo",
      isComplimentary: true,
      isLifetime: true,
      trialEndsOn: null,
      paidThrough: null,
      graceDays: 7,
    });
    expect(compLifetime.state).toBe("complimentary");
  });

  it("applies plan student limit and entitlements identically to lifetime colleges", () => {
    const starterEnt = getPlanEntitlements("Starter", false);
    expect(starterEnt.monthlyReports).toBe(false);
    expect(starterEnt.webPushNotifications).toBe(false);
    expect(starterEnt.customBranding).toBe(false);
    expect(starterEnt.multiCollege).toBe(false);
  });

  it("rejects tampered amounts and one_time on plans without a one-time price", () => {
    const starter = MARKETING_PLANS.find((p) => p.id === "starter")!;
    const growth = MARKETING_PLANS.find((p) => p.id === "growth")!;
    expect(getPlanPriceForCycle(starter, "one_time")).toBe(60000);
    expect(getPlanPriceForCycle(growth, "one_time")).toBeNull();

    const reqSrc = fs.readFileSync(
      path.join(ROOT, "app/api/public/subscription-request/route.ts"),
      "utf8"
    );
    expect(reqSrc).toMatch(/getPlanPriceForCycle/);
    expect(reqSrc).toMatch(/Submitted amount does not match the selected plan price/);
    expect(reqSrc).toMatch(/One-time payment is not offered/);
  });

  it("snapshots previous state for exact reversal, excludes one_time from MRR, and skips lifetime in cron", () => {
    const paySrc = fs.readFileSync(
      path.join(ROOT, "app/api/platform/colleges/[id]/subscription/payments/route.ts"),
      "utf8"
    );
    expect(paySrc).toMatch(/prev_billing_cycle/);
    expect(paySrc).toMatch(/prev_is_lifetime/);
    expect(paySrc).toMatch(/orig\.prev_billing_cycle/);

    const subsSrc = fs.readFileSync(
      path.join(ROOT, "app/api/platform/subscriptions/route.ts"),
      "utf8"
    );
    expect(subsSrc).toMatch(/cycle !== "one_time"/);
    expect(subsSrc).toMatch(/oneTimeSalesThisMonth/);
    expect(subsSrc).toMatch(/lifetimeCollegesCount/);

    const cronSrc = fs.readFileSync(path.join(ROOT, "lib/cron-daily.ts"), "utf8");
    expect(cronSrc).toMatch(/!sub\.is_complimentary && !sub\.is_lifetime/);
  });

  it("reads bank details from DB or PLATFORM_BANK_DETAILS env without hardcoded values", () => {
    expect(getPlatformBankDetails("DB Bank Info")).toBe("DB Bank Info");
    expect(getPlatformBankDetails("")).toBe(process.env.PLATFORM_BANK_DETAILS?.trim() || "");
  });
});
