import React from "react";
import { Card } from "@/components/ui/Card";
import { AlertCircle, CheckCircle2, Calendar, ShieldCheck } from "lucide-react";

export function ProductPreview() {
  return (
    <Card className="p-0 overflow-hidden bg-[#FFFFFF] border-[#E4E1DA]" aria-label="Product preview">
      {/* Mini App Top Bar (mirrors OwnerShell) */}
      <div className="px-4 py-2.5 bg-[#FFFFFF] border-b border-[#E4E1DA] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-[4px] bg-[#1F5C4D] text-[#FFFFFF] flex items-center justify-center text-[11px] font-serif font-semibold shrink-0">
            R
          </div>
          <span className="font-serif font-semibold text-xs text-[#1C1F23] truncate">
            Royal Tutorial College
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-[4px] bg-[#FAF9F6] border border-[#E4E1DA] text-[10px] font-medium text-[#1C1F23] tabular-nums">
            Year: <strong className="text-[#1F5C4D]">2026</strong>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[10px] font-medium inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
            Owner
          </span>
        </div>
      </div>

      {/* Mini KPI Row */}
      <div className="p-3.5 bg-[#FAF9F6] space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
            <div className="text-[10px] text-[#5F6670]">Active Classes</div>
            <div className="text-sm font-semibold text-[#1C1F23] tabular-nums mt-0.5">14</div>
          </div>
          <div className="p-2.5 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
            <div className="text-[10px] text-[#5F6670]">Collected</div>
            <div className="text-sm font-semibold text-[#1F5C4D] tabular-nums mt-0.5">
              LKR 248,500
            </div>
          </div>
          <div className="p-2.5 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
            <div className="text-[10px] text-[#5F6670]">Pending Fees</div>
            <div className="text-sm font-semibold text-[#9A5B00] tabular-nums mt-0.5">
              LKR 32,000
            </div>
          </div>
        </div>

        {/* 1. Timetable Clash Refusal */}
        <div className="p-3 rounded-[6px] border border-[#F5C7C3] bg-[#FFF8F6]">
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A32A2A]">
                Timetable Clash Refused
              </div>
              <p className="text-xs text-[#1C1F23] mt-0.5">
                Mr Perera already teaches Grade 8 Science on Tuesday 4:00 to 5:00 pm.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Teacher Salary Card */}
        <div className="p-3 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar
                className="w-3.5 h-3.5 text-[#1F5C4D] shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-[#1C1F23] truncate">
                Salary — Grade 10 Maths
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[10.5px] font-medium tabular-nums shrink-0">
              5 of 8 sessions
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[#E4E1DA] flex items-baseline justify-between text-xs">
            <span className="text-[#5F6670]">Calculated payout</span>
            <span className="font-semibold text-sm text-[#1C1F23] tabular-nums">
              LKR 24,000
            </span>
          </div>
        </div>

        {/* 3. Fee Status Row */}
        <div className="p-3 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-medium text-[#1C1F23]">Amaya Silva</div>
              <div className="text-[11px] text-[#5F6670] mt-0.5 tabular-nums truncate">
                Grade 10 Maths • December • #2026-0142
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[10.5px] font-semibold shrink-0">
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              Paid (Cash)
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
