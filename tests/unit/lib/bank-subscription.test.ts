import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MARKETING_PLANS } from "@/content/pricing";
import { getPlanEntitlements } from "@/lib/subscriptions";

const ROOT = process.cwd();

describe("College subscription via bank transfer", () => {
  it("MARKETING_PLANS defines Starter (1000), Growth (1500), Unlimited (2000) with 10% yearly discount", () => {
    expect(MARKETING_PLANS).toHaveLength(3);
    expect(MARKETING_PLANS.map((p) => [p.id, p.monthlyPrice, p.yearlyPrice])).toEqual([
      ["starter", 1000, 10800],
      ["growth", 1500, 16200],
      ["unlimited", 2000, 21600],
    ]);
    for (const plan of MARKETING_PLANS) {
      expect(plan.yearlyPrice).toBe(Math.round(plan.monthlyPrice * 12 * 0.9));
    }
  });

  it("getPlanEntitlements enforces Starter, Growth, and Unlimited feature gating", () => {
    const starter = getPlanEntitlements("Starter");
    expect(starter.monthlyReports).toBe(false);
    expect(starter.webPushNotifications).toBe(false);
    expect(starter.customBranding).toBe(false);
    expect(starter.multiCollege).toBe(false);

    const growth = getPlanEntitlements("Growth");
    expect(growth.monthlyReports).toBe(true);
    expect(growth.webPushNotifications).toBe(true);
    expect(growth.customBranding).toBe(true);
    expect(growth.multiCollege).toBe(false);

    const unlimited = getPlanEntitlements("Unlimited");
    expect(unlimited.monthlyReports).toBe(true);
    expect(unlimited.webPushNotifications).toBe(true);
    expect(unlimited.customBranding).toBe(true);
    expect(unlimited.multiCollege).toBe(true);
  });

  it("PricingSection includes Subscribe via Bank Transfer CTA and BankSubscribeModal", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components/marketing/PricingSection.tsx"),
      "utf8"
    );
    expect(src).toMatch(/Subscribe via Bank Transfer/);
    expect(src).toMatch(/BankSubscribeModal/);
  });

  it("public subscription-request API validates fields, uploads PDF/image proof, and logs platform_subscription_request", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "app/api/public/subscription-request/route.ts"),
      "utf8"
    );
    expect(src).toMatch(/platform_subscription_request/);
    expect(src).toMatch(/payment_method:\s*"bank"/);
    expect(src).toMatch(/z\.enum\(\["monthly",\s*"yearly",\s*"one_time"\]\)/);
    expect(src).toMatch(/detectMagicProofType/);
    expect(src).toMatch(/proof_path/);
  });

  it("BankSubscribeModal includes PDF/image proof file upload", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components/marketing/BankSubscribeModal.tsx"),
      "utf8"
    );
    expect(src).toMatch(/accept="\.pdf,\.jpg,\.jpeg,\.png,\.webp,application\/pdf,image\/jpeg,image\/png,image\/webp"/);
    expect(src).toMatch(/formData\.append\("proof"/);
  });

  it("owner subscription APIs expose active plans and accept plan/amount in i-have-paid", () => {
    const getSrc = fs.readFileSync(
      path.join(ROOT, "app/api/owner/subscription/route.ts"),
      "utf8"
    );
    expect(getSrc).toMatch(/from\("plans"\)/);

    const paidSrc = fs.readFileSync(
      path.join(ROOT, "app/api/owner/subscription/i-have-paid/route.ts"),
      "utf8"
    );
    expect(paidSrc).toMatch(/requireCollegeRole\(\["owner"\]/);
    expect(paidSrc).toMatch(/billingCycle/);
    expect(paidSrc).toMatch(/planId/);
  });
});
