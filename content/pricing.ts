export interface PricingPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  oneTimePrice: number | null;
  oneTimeTermMonths: number | null;
  studentLimit: number | null;
  features: string[];
  excludedFeatures?: string[];
}

export function getPlanPriceForCycle(
  plan: Pick<PricingPlan, "monthlyPrice" | "yearlyPrice" | "oneTimePrice">,
  cycle: "monthly" | "yearly" | "one_time"
): number | null {
  if (cycle === "monthly") return plan.monthlyPrice;
  if (cycle === "yearly") return plan.yearlyPrice;
  return plan.oneTimePrice;
}

/**
 * Public pricing plans shown on /pricing.
 * Annual billing includes a 10% discount (monthlyPrice * 12 * 0.9).
 * Matches the seeded plans in supabase/migrations/20261206000001_one_time_payment_option.sql.
 */
export const MARKETING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 1000,
    yearlyPrice: 10800,
    oneTimePrice: 60000,
    oneTimeTermMonths: null,
    studentLimit: 100,
    features: [
      "Up to 100 active students",
      "Unlimited teachers, subjects & classes",
      "Timetable clash checks & 3-day marking window",
      "Student fee tracking & PDF receipts",
      "Teacher salary calculation & PDF invoices",
      "Academic years & automatic grade promotion",
    ],
    excludedFeatures: [
      "Monthly financial & salary PDF reports",
      "Web Push notifications",
      "Custom college logo on PDFs",
      "Multi-college owner & teacher logins",
      "Public college website & timetable page",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    monthlyPrice: 1500,
    yearlyPrice: 16200,
    oneTimePrice: null,
    oneTimeTermMonths: null,
    studentLimit: 300,
    features: [
      "Up to 300 active students",
      "Everything in Starter",
      "Monthly financial & salary PDF reports",
      "In-app & Web Push notifications",
      "Custom college logo & letterhead on PDFs",
    ],
    excludedFeatures: [
      "Unlimited students",
      "Multi-college owner & teacher logins",
      "Public college website & timetable page",
    ],
  },
  {
    id: "unlimited",
    name: "Unlimited",
    monthlyPrice: 2000,
    yearlyPrice: 21600,
    oneTimePrice: null,
    oneTimeTermMonths: null,
    studentLimit: null,
    features: [
      "Unlimited active students",
      "Everything in Growth",
      "Multi-college owner & teacher logins",
      "Public college website & timetable page",
      "Priority onboarding & setup support",
    ],
    excludedFeatures: [],
  },
];
