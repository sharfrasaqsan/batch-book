"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { CheckCircle2 } from "lucide-react";

type SizeKey = "solo" | "institute" | "multibranch";

const SIZE_PROFILES: Record<
  SizeKey,
  {
    label: string;
    title: string;
    summary: string;
    bullets: string[];
  }
> = {
  solo: {
    label: "Small Center (1–3 Teachers)",
    title: "Keep student fees and class schedules tidy without spreadsheets",
    summary:
      "Ideal for tuition centers with up to 100 students starting out on the Starter plan.",
    bullets: [
      "Grades 1–13 ready on day one",
      "Cash & bank fee receipts with PDF export",
      "Mark attendance straight from your phone",
    ],
  },
  institute: {
    label: "Growing Institute (4–20 Teachers)",
    title: "Stop hall clashes and automate monthly teacher salary payouts",
    summary:
      "Built for busy institutes managing multiple batches, subjects, and 300+ students.",
    bullets: [
      "Hard clash blocking for teachers & 3-hall limit",
      "3-day marking window with owner correction approvals",
      "Automatic percentage or per-session teacher salary PDFs",
    ],
  },
  multibranch: {
    label: "Multi-Branch College",
    title: "Run multiple branches with one login and isolated college ledgers",
    summary:
      "Switch between campuses in one click while keeping every branch's fees and rosters separate.",
    bullets: [
      "Separate college_id isolation per branch",
      "Teachers can belong to multiple colleges with one email",
      "Centralized subscription & capacity tracking",
    ],
  },
};

export function CollegeSizeTabs() {
  const [size, setSize] = useState<SizeKey>("institute");
  const active = SIZE_PROFILES[size];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="College sizes"
        className="inline-flex flex-wrap p-1 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] gap-1"
      >
        {(Object.keys(SIZE_PROFILES) as SizeKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={size === key}
            onClick={() => setSize(key)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              size === key
                ? "bg-[#1F5C4D] text-[#FFFFFF]"
                : "text-[#5F6670] hover:text-[#1C1F23]"
            }`}
          >
            {SIZE_PROFILES[key].label}
          </button>
        ))}
      </div>

      <Card className="p-6 bg-[#FFFFFF]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6">
            <h3 className="font-serif text-xl font-semibold text-[#1C1F23]">
              {active.title}
            </h3>
            <p className="text-sm text-[#5F6670] mt-2 leading-relaxed">
              {active.summary}
            </p>
          </div>
          <ul className="md:col-span-6 space-y-2.5 text-sm text-[#1C1F23]">
            {active.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="w-4 h-4 text-[#1F5C4D] shrink-0 mt-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  );
}
