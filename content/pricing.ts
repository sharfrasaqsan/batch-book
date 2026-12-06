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
  excludedFeatures?: string[];
}

/**
 * Public pricing plans shown on /pricing.
 * Annual billing includes a 10% discount (monthlyPrice * 12 * 0.9).
 * Matches the seeded plans in supabase/migrations/20261205000001_update_plan_pricing.sql.
 */
export const MARKETING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 1000,
    yearlyPrice: 10800,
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
    ],
  },
  {
    id: "growth",
    name: "Growth",
    monthlyPrice: 1500,
    yearlyPrice: 16200,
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
    ],
  },
  {
    id: "unlimited",
    name: "Unlimited",
    monthlyPrice: 2000,
    yearlyPrice: 21600,
    studentLimit: null,
    features: [
      "Unlimited active students",
      "Everything in Growth",
      "Multi-college owner & teacher logins",
      "Priority onboarding & setup support",
    ],
    excludedFeatures: [],
  },
];
