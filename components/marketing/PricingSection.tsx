"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Card } from "@/components/ui/Card";
import { Check, Landmark, Lock, Mail, Phone, X } from "lucide-react";
import { formatLKR } from "@/lib/money";
import { getSiteConfig } from "@/content/site";
import type { PricingPlan } from "@/content/pricing";

const BankSubscribeModal = dynamic(
  () => import("@/components/marketing/BankSubscribeModal").then((m) => m.BankSubscribeModal),
  { ssr: false }
);

export interface PricingSectionProps {
  plans: PricingPlan[];
  demoUrl: string | null;
}

export function PricingSection({ plans, demoUrl }: PricingSectionProps) {
  const [cycle, setCycle] = useState<"monthly" | "yearly" | "one_time">("monthly");
  const [studentCount, setStudentCount] = useState<number>(150);
  const [subscribePlanId, setSubscribePlanId] = useState<string | null>(null);

  const hasOneTimePlans = plans.some((p) => p.oneTimePrice !== null && p.oneTimePrice !== undefined);

  if (plans.length === 0) {
    return (
      <Card className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-xl font-semibold text-text-main">
            Pricing on request
          </h3>
          <p className="text-sm text-text-muted mt-1">
            Plans are tailored to your student count and billing cycle.
          </p>
        </div>
        {demoUrl && (
          <a
            href={demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors shrink-0"
          >
            Book a demo
          </a>
        )}
      </Card>
    );
  }

  const siteConfig = getSiteConfig();
  const contactPhone = siteConfig.contactPhone || "0751230001";
  const contactEmail = siteConfig.contactEmail || "sharfrasaqsan@gmail.com";

  const visiblePlans = plans;

  const recommendedPlan =
    visiblePlans.find((p) => p.studentLimit === null || studentCount <= p.studentLimit) ||
    visiblePlans[visiblePlans.length - 1] ||
    plans[0];

  const recPrice =
    cycle === "one_time"
      ? recommendedPlan.oneTimePrice ?? recommendedPlan.monthlyPrice
      : cycle === "yearly"
      ? recommendedPlan.yearlyPrice
      : recommendedPlan.monthlyPrice;

  return (
    <div>
      {/* Plan & Capacity Estimator */}
      <div className="mb-6 p-4 rounded-[6px] border border-border bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="student-estimator" className="text-xs font-semibold text-text-main">
              How many students do you have?
            </label>
            <span className="text-xs font-semibold text-primary tabular-nums">
              {studentCount >= 500 ? "500+" : studentCount} students
            </span>
          </div>
          <input
            id="student-estimator"
            type="range"
            min={20}
            max={500}
            step={10}
            value={studentCount}
            onChange={(e) => setStudentCount(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
        </div>
        <div className="text-xs sm:text-right shrink-0">
          <div className="text-text-muted">Recommended plan</div>
          <div className="font-semibold text-primary mt-0.5 tabular-nums">
            {cycle === "one_time" ? (
              <>{recommendedPlan.name} (Contact team)</>
            ) : (
              <>
                {recommendedPlan.name} ({formatLKR(recPrice)}
                {cycle === "yearly" ? "/yr" : "/mo"})
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex p-1 rounded-[6px] border border-border bg-surface"
        >
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              cycle === "monthly"
                ? "bg-primary text-on-primary"
                : "text-text-muted hover:text-text-main"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              cycle === "yearly"
                ? "bg-primary text-on-primary"
                : "text-text-muted hover:text-text-main"
            }`}
          >
            Yearly
          </button>
            <button
              type="button"
              onClick={() => setCycle("one_time")}
              className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                cycle === "one_time"
                  ? "bg-primary text-on-primary"
                  : "text-text-muted hover:text-text-main"
              }`}
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              One-time
            </button>
        </div>
        {cycle === "yearly" && (
          <span className="text-xs font-medium text-primary bg-primary-soft px-2.5 py-1 rounded-[6px]">
            Save 10% on yearly billing
          </span>
        )}
        {cycle === "one_time" && (
          <span className="text-xs font-medium text-warning-text bg-warning-bg border border-warning-border px-2.5 py-1 rounded-[6px] inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" aria-hidden="true" />
            Contact team for one-time licensing
          </span>
        )}
      </div>

      {cycle === "one_time" ? (
        <Card className="p-6 sm:p-8 border-border bg-surface">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] bg-warning-bg text-warning-text border border-warning-border text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>One-time Payment Locked</span>
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-text-main">
              Contact our team for one-time licensing
            </h3>
            <p className="text-sm text-text-muted leading-relaxed">
              Self-serve one-time checkout is currently locked. Please contact our team directly to discuss one-time licensing and custom setup for your college.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={`tel:${contactPhone}`}
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span className="tabular-nums">{contactPhone}</span>
              </a>
              <a
                href={`mailto:${contactEmail}`}
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary hover:text-primary transition-colors"
              >
                <Mail className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>{contactEmail}</span>
              </a>
            </div>
          </div>
        </Card>
      ) : (
      <div
        className={`grid grid-cols-1 gap-4 ${
          visiblePlans.length === 1
            ? "md:grid-cols-1 max-w-md"
            : visiblePlans.length === 2
            ? "md:grid-cols-2 max-w-3xl"
            : "md:grid-cols-3"
        }`}
      >
        {visiblePlans.map((plan) => {
          const price = cycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
          const yearlySaving = plan.monthlyPrice * 12 - plan.yearlyPrice;
          const isRecommended = recommendedPlan.id === plan.id;

          return (
            <Card
              key={plan.id}
              className={`p-5 flex flex-col justify-between gap-5 transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 ${
                isRecommended
                  ? "border-primary border-t-4 border-t-primary shadow-[0_10px_28px_-12px_rgba(31,92,77,0.22)]"
                  : "hover:border-primary/50"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-semibold text-text-main">
                      {plan.name}
                    </h3>
                    {isRecommended && (
                      <span className="px-2 py-0.5 rounded-[4px] bg-primary-soft text-primary text-[10px] font-semibold uppercase">
                        Best fit
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-text-muted tabular-nums">
                    {plan.studentLimit !== null
                      ? `Up to ${plan.studentLimit} students`
                      : "Unlimited students"}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="text-2xl font-semibold text-text-main tabular-nums">
                    {formatLKR(price)}
                    <span className="text-xs font-normal text-text-muted">
                      {" "}
                      {`/ ${cycle === "yearly" ? "year" : "month"}`}
                    </span>
                  </div>
                  {cycle === "yearly" && yearlySaving > 0 && (
                    <div className="text-xs text-primary mt-1 tabular-nums">
                      Save {formatLKR(yearlySaving)} per year
                    </div>
                  )}
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-text-muted">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className="w-4 h-4 text-primary shrink-0 mt-0.5"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                  {(plan.excludedFeatures || []).map((feat) => (
                    <li key={feat} className="flex items-start gap-2 opacity-60">
                      <X
                        className="w-4 h-4 text-danger-text shrink-0 mt-0.5"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setSubscribePlanId(plan.id)}
                  className="w-full min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors cursor-pointer"
                >
                  <Landmark className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Subscribe via Bank Transfer
                </button>
                {demoUrl && (
                  <a
                    href={demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary hover:text-primary transition-colors"
                  >
                    Book a demo
                  </a>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      )}

      {subscribePlanId !== null && (
        <BankSubscribeModal
          open={true}
          onClose={() => setSubscribePlanId(null)}
          plans={plans}
          initialPlanId={subscribePlanId || plans[0]?.id || ""}
          initialCycle={cycle}
        />
      )}
    </div>
  );
}
