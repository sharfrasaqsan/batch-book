export const DEFAULT_BANK_DETAILS = [
  "Account Name: A. Mohamed Sharfiras",
  "Bank: People's Bank",
  "Branch: Kinniya",
  "Account No.: 094200120075509",
  "SWIFT Code: PSBKLKLX",
  "Reference Code: TMS-<Your college name>",
].join("\n");

export interface PricingPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  studentLimit: number | null;
  features: string[];
}

/**
 * Public pricing plans shown on /.
 * Matches the seeded plans in supabase/migrations/20261204000006_college_subscriptions.sql.
 * Later this can be swapped to read directly from the `plans` table without changing PricingSection.
 */
export const MARKETING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 5000,
    yearlyPrice: 50000,
    studentLimit: 100,
    features: [
      "Up to 100 students",
      "Unlimited teachers and classes",
      "Timetable clash checks & 3-day marking window",
      "Fee receipts & teacher salary invoice PDFs",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    monthlyPrice: 10000,
    yearlyPrice: 100000,
    studentLimit: 300,
    features: [
      "Up to 300 students",
      "Everything in Starter",
      "Monthly financial & salary PDF reports",
      "In-app & Web Push notifications",
    ],
  },
  {
    id: "unlimited",
    name: "Unlimited",
    monthlyPrice: 20000,
    yearlyPrice: 200000,
    studentLimit: null,
    features: [
      "Unlimited students",
      "Everything in Growth",
      "Owner & Teacher multi-college logins",
      "Priority onboarding support",
    ],
  },
];
