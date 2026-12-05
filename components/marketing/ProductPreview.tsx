import React from "react";
import { Card } from "@/components/ui/Card";
import { AlertCircle, CheckCircle2, Calendar } from "lucide-react";

export function ProductPreview() {
  return (
    <div className="space-y-3" aria-label="Product preview">
      {/* 1. Timetable Clash Refusal */}
      <Card className="p-4 border-[#F5C7C3] bg-[#FFF8F6]">
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A32A2A]">
              Timetable Clash Refused
            </div>
            <p className="text-xs text-[#1C1F23] mt-1">
              Mr Perera already teaches Grade 8 Science on Tuesday 4:00 to 5:00 pm.
            </p>
          </div>
        </div>
      </Card>

      {/* 2. Teacher Salary Card */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar
              className="w-4 h-4 text-[#1F5C4D]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-[#1C1F23]">
              Teacher Salary — Grade 10 Maths
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-medium tabular-nums">
            5 of 8 sessions
          </span>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#E4E1DA] flex items-baseline justify-between text-xs">
          <span className="text-[#5F6670]">Calculated payout (this month)</span>
          <span className="font-semibold text-sm text-[#1C1F23] tabular-nums">
            LKR 24,000.00
          </span>
        </div>
      </Card>

      {/* 3. Fee Status Row */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-medium text-[#1C1F23]">Amaya Silva</div>
            <div className="text-[#5F6670] mt-0.5 tabular-nums">
              Grade 10 Maths • December Fee • Receipt #2026-0142
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-semibold">
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              Paid (Cash)
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
