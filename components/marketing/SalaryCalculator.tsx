"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { formatLKR } from "@/lib/money";
import { Wallet } from "lucide-react";

export function SalaryCalculator() {
  const [students, setStudents] = useState(30);
  const [fee, setFee] = useState(2500);
  const [splitPct, setSplitPct] = useState(70);
  const [sessionsMarked, setSessionsMarked] = useState(6);
  const [totalSessions] = useState(8);

  const totalFeesCollected = students * fee;
  const fullMonthlyShare = Math.round((totalFeesCollected * splitPct) / 100);
  const proratedPayout = Math.round((fullMonthlyShare * sessionsMarked) / totalSessions);

  return (
    <Card className="p-5 bg-[#FFFFFF]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Live Salary Estimator
            </div>
            <h3 className="font-serif text-lg font-semibold text-[#1C1F23] mt-1">
              See how teacher payouts work out automatically
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="calc-students" className="font-medium text-[#1C1F23]">
                  Paid Students
                </label>
                <span className="font-semibold text-[#1F5C4D] tabular-nums">{students}</span>
              </div>
              <input
                id="calc-students"
                type="range"
                min={5}
                max={80}
                step={1}
                value={students}
                onChange={(e) => setStudents(Number(e.target.value))}
                className="w-full accent-[#1F5C4D] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="calc-fee" className="font-medium text-[#1C1F23]">
                  Monthly Class Fee
                </label>
                <span className="font-semibold text-[#1F5C4D] tabular-nums">
                  {formatLKR(fee)}
                </span>
              </div>
              <input
                id="calc-fee"
                type="range"
                min={1000}
                max={6000}
                step={250}
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                className="w-full accent-[#1F5C4D] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="calc-split" className="font-medium text-[#1C1F23]">
                  Teacher Split %
                </label>
                <span className="font-semibold text-[#1F5C4D] tabular-nums">{splitPct}%</span>
              </div>
              <input
                id="calc-split"
                type="range"
                min={50}
                max={85}
                step={5}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="w-full accent-[#1F5C4D] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="calc-sessions" className="font-medium text-[#1C1F23]">
                  Sessions Marked
                </label>
                <span className="font-semibold text-[#1F5C4D] tabular-nums">
                  {sessionsMarked} / {totalSessions}
                </span>
              </div>
              <input
                id="calc-sessions"
                type="range"
                min={1}
                max={totalSessions}
                step={1}
                value={sessionsMarked}
                onChange={(e) => setSessionsMarked(Number(e.target.value))}
                className="w-full accent-[#1F5C4D] cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-4 rounded-[6px] border border-[#C2DDD4] bg-[#E6F0EC] space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#1F5C4D]">
            <Wallet className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Calculated Monthly Payout</span>
          </div>
          <div className="flex justify-between text-[#5F6670] tabular-nums pt-2 border-t border-[#C2DDD4]">
            <span>Fees collected ({students} × {formatLKR(fee)})</span>
            <span className="font-medium text-[#1C1F23]">{formatLKR(totalFeesCollected)}</span>
          </div>
          <div className="flex justify-between text-[#5F6670] tabular-nums">
            <span>Teacher share ({splitPct}%)</span>
            <span className="font-medium text-[#1C1F23]">{formatLKR(fullMonthlyShare)}</span>
          </div>
          <div className="flex justify-between text-[#5F6670] tabular-nums">
            <span>Attendance ratio</span>
            <span className="font-medium text-[#1C1F23]">
              {sessionsMarked} of {totalSessions} sessions
            </span>
          </div>
          <div className="flex justify-between items-baseline pt-2 border-t border-[#C2DDD4]">
            <span className="font-semibold text-[#1C1F23]">Net Teacher Salary</span>
            <span className="text-lg font-semibold text-[#1F5C4D] tabular-nums">
              {formatLKR(proratedPayout)}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
