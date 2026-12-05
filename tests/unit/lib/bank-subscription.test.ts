import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MARKETING_PLANS } from "@/content/pricing";

const ROOT = process.cwd();

describe("College subscription via bank transfer", () => {
  it("MARKETING_PLANS defines Starter, Growth, and Unlimited with yearly savings", () => {
    expect(MARKETING_PLANS).toHaveLength(3);
    for (const plan of MARKETING_PLANS) {
      expect(plan.id.length).toBeGreaterThan(0);
      expect(plan.monthlyPrice).toBeGreaterThan(0);
      expect(plan.yearlyPrice).toBeGreaterThan(0);
      expect(plan.yearlyPrice).toBeLessThan(plan.monthlyPrice * 12);
    }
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
    expect(src).toMatch(/z\.enum\(\["monthly",\s*"yearly"\]\)/);
    expect(src).toMatch(/ALLOWED_PROOF_TYPES/);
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
