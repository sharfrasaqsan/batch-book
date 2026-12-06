"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Card } from "@/components/ui/Card";
import { Check, Landmark, X } from "lucide-react";
import { formatLKR } from "@/lib/money";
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
          <h3 className="font-serif text-xl font-semibold text-[#1C1F23]">
            Pricing on request
          </h3>
          <p className="text-sm text-[#5F6670] mt-1">
            Plans are tailored to your student count and billing cycle.
          </p>
        </div>
        {demoUrl && (
          <a
            href={demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-colors shrink-0"
          >
            Book a demo
          </a>
        )}
      </Card>
    );
  }

  const visiblePlans =
    cycle === "one_time"
      ? plans.filter((p) => p.oneTimePrice !== null && p.oneTimePrice !== undefined)
      : plans;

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
      <div className="mb-6 p-4 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="student-estimator" className="text-xs font-semibold text-[#1C1F23]">
              How many students do you have?
            </label>
            <span className="text-xs font-semibold text-[#1F5C4D] tabular-nums">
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
            className="w-full accent-[#1F5C4D] cursor-pointer"
          />
        </div>
        <div className="text-xs sm:text-right shrink-0">
          <div className="text-[#5F6670]">Recommended plan</div>
          <div className="font-semibold text-[#1F5C4D] mt-0.5 tabular-nums">
            {recommendedPlan.name} ({formatLKR(recPrice)}
            {cycle === "one_time" ? " once" : cycle === "yearly" ? "/yr" : "/mo"})
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex p-1 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]"
        >
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              cycle === "monthly"
                ? "bg-[#1F5C4D] text-[#FFFFFF]"
                : "text-[#5F6670] hover:text-[#1C1F23]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              cycle === "yearly"
                ? "bg-[#1F5C4D] text-[#FFFFFF]"
                : "text-[#5F6670] hover:text-[#1C1F23]"
            }`}
          >
            Yearly
          </button>
          {hasOneTimePlans && (
            <button
              type="button"
              onClick={() => setCycle("one_time")}
              className={`px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                cycle === "one_time"
                  ? "bg-[#1F5C4D] text-[#FFFFFF]"
                  : "text-[#5F6670] hover:text-[#1C1F23]"
              }`}
            >
              One-time
            </button>
          )}
        </div>
        {cycle === "yearly" && (
          <span className="text-xs font-medium text-[#1F5C4D] bg-[#E6F0EC] px-2.5 py-1 rounded-[6px]">
            Save 10% on yearly billing
          </span>
        )}
        {cycle === "one_time" && (
          <span className="text-xs font-medium text-[#1F5C4D] bg-[#E6F0EC] px-2.5 py-1 rounded-[6px]">
            Pay once, no renewals
          </span>
        )}
      </div>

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
          const price =
            cycle === "one_time"
              ? plan.oneTimePrice ?? plan.monthlyPrice
              : cycle === "yearly"
              ? plan.yearlyPrice
              : plan.monthlyPrice;
          const yearlySaving = plan.monthlyPrice * 12 - plan.yearlyPrice;
          const isRecommended = recommendedPlan.id === plan.id;

          return (
            <Card
              key={plan.id}
              className={`p-5 flex flex-col justify-between gap-5 transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 ${
                isRecommended
                  ? "border-[#1F5C4D] border-t-4 border-t-[#1F5C4D] shadow-[0_10px_28px_-12px_rgba(31,92,77,0.22)]"
                  : "hover:border-[#1F5C4D]/50"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-semibold text-[#1C1F23]">
                      {plan.name}
                    </h3>
                    {isRecommended && (
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[10px] font-semibold uppercase">
                        Best fit
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#5F6670] tabular-nums">
                    {plan.studentLimit !== null
                      ? `Up to ${plan.studentLimit} students`
                      : "Unlimited students"}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="text-2xl font-semibold text-[#1C1F23] tabular-nums">
                    {formatLKR(price)}
                    <span className="text-xs font-normal text-[#5F6670]">
                      {" "}
                      {cycle === "one_time"
                        ? "one-time"
                        : `/ ${cycle === "yearly" ? "year" : "month"}`}
                    </span>
                  </div>
                  {cycle === "yearly" && yearlySaving > 0 && (
                    <div className="text-xs text-[#1F5C4D] mt-1 tabular-nums">
                      Save {formatLKR(yearlySaving)} per year
                    </div>
                  )}
                  {cycle === "one_time" && (
                    <div className="text-xs text-[#1F5C4D] mt-1 space-y-0.5">
                      <div className="font-medium">Pay once, no renewals</div>
                      <div className="text-[#5F6670]">
                        {plan.oneTimeTermMonths !== null
                          ? `Includes hosting and support for ${plan.oneTimeTermMonths} months`
                          : "Includes hosting and support for as long as the service operates"}
                      </div>
                    </div>
                  )}
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-[#5F6670]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className="w-4 h-4 text-[#1F5C4D] shrink-0 mt-0.5"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                  {(plan.excludedFeatures || []).map((feat) => (
                    <li key={feat} className="flex items-start gap-2 opacity-60">
                      <X
                        className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5"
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
                  className="w-full min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-xs font-medium hover:bg-[#17473B] transition-colors cursor-pointer"
                >
                  <Landmark className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Subscribe via Bank Transfer
                </button>
                {demoUrl && (
                  <a
                    href={demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-medium text-[#1C1F23] hover:border-[#1F5C4D] hover:text-[#1F5C4D] transition-colors"
                  >
                    Book a demo
                  </a>
                )}
              </div>
            </Card>
          );
        })}
      </div>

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
