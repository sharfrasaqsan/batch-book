"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Calendar, CheckCircle2, FileText, Clock, Users } from "lucide-react";

type TabKey = "owner" | "teacher" | "reports";

export function PortalShowcase() {
  const [tab, setTab] = useState<TabKey>("owner");

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Portal views"
        className="inline-flex flex-wrap p-1 rounded-[6px] border border-border bg-surface gap-1"
      >
        {(
          [
            ["owner", "Owner Timetable & Fees"],
            ["teacher", "Teacher 3-Day Marking"],
            ["reports", "Salary Invoice & Reports"],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              tab === key
                ? "bg-primary text-on-primary"
                : "text-text-muted hover:text-text-main"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "owner" && (
        <Card className="p-5 bg-surface">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-semibold text-text-main">
                  Weekly Timetable Slots
                </h3>
                <span className="text-[11px] text-text-muted">Max 3 concurrent halls</span>
              </div>
              <div className="divide-y divide-border border border-border rounded-[6px]">
                {[
                  {
                    cls: "Grade 10 Mathematics",
                    teacher: "Mr K. Perera",
                    time: "Mon 4:00 – 5:30 pm",
                    students: "34 enrolled",
                  },
                  {
                    cls: "Grade 11 Science",
                    teacher: "Ms N. Fernando",
                    time: "Tue 4:00 – 5:30 pm",
                    students: "28 enrolled",
                  },
                  {
                    cls: "A/L Combined Maths",
                    teacher: "Mr K. Perera",
                    time: "Sat 8:30 – 11:00 am",
                    students: "41 enrolled",
                  },
                ].map((slot) => (
                  <div
                    key={slot.cls}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-text-main">{slot.cls}</div>
                      <div className="text-text-muted mt-0.5">{slot.teacher}</div>
                    </div>
                    <div className="sm:text-right tabular-nums">
                      <div className="font-medium text-primary">{slot.time}</div>
                      <div className="text-text-muted mt-0.5">{slot.students}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-serif text-base font-semibold text-text-main">
                Recent Fee Receipts
              </h3>
              <div className="divide-y divide-border border border-border rounded-[6px] bg-background">
                {[
                  { student: "Amaya Silva", amount: "LKR 2,500", method: "Cash", no: "#2026-0142" },
                  { student: "Kasun Jayawardena", amount: "LKR 3,000", method: "Bank", no: "#2026-0141" },
                  { student: "Nethmi Bandara", amount: "LKR 2,500", method: "Cash", no: "#2026-0140" },
                ].map((fee) => (
                  <div key={fee.no} className="p-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-medium text-text-main">{fee.student}</div>
                      <div className="text-[11px] text-text-muted tabular-nums">
                        {fee.no} • {fee.method}
                      </div>
                    </div>
                    <div className="font-semibold text-primary tabular-nums">{fee.amount}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {tab === "teacher" && (
        <Card className="p-5 bg-surface">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-serif text-base font-semibold text-text-main">
                Teacher Today View — Mr K. Perera
              </h3>
              <p className="text-xs text-text-muted">
                Teachers see only their assigned classes and rosters—never student fee records.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-warning-bg text-warning-text text-xs font-medium shrink-0">
              <Clock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              3-day marking window
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-[6px] border border-border bg-background space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-text-main">Grade 10 Mathematics</span>
                <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[10.5px] font-semibold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                  Completed
                </span>
              </div>
              <div className="text-xs text-text-muted tabular-nums flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  4:00 – 5:30 pm
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  31 / 34 present
                </span>
              </div>
            </div>

            <div className="p-4 rounded-[6px] border border-border bg-surface space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-text-main">A/L Combined Maths (Make-up)</span>
                <span className="px-2 py-0.5 rounded-full bg-background text-text-muted text-[10.5px] font-semibold">
                  Scheduled
                </span>
              </div>
              <div className="text-xs text-text-muted tabular-nums">
                Extra session • Clash-checked • Tap to mark attendance
              </div>
            </div>
          </div>
        </Card>
      )}

      {tab === "reports" && (
        <Card className="p-5 bg-surface">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="p-4 rounded-[6px] border border-border bg-background space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
                  <span className="text-xs font-semibold text-text-main">
                    Teacher Salary Invoice PDF
                  </span>
                </div>
                <span className="text-[11px] font-mono text-text-muted">INV-2026-0038</span>
              </div>
              <div className="text-xs space-y-1.5 border-t border-border pt-3 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-text-muted">Teacher</span>
                  <span className="font-medium text-text-main">Mr K. Perera</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Completed Sessions</span>
                  <span className="font-medium text-text-main">5 of 8</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Payout Mode</span>
                  <span className="font-medium text-text-main">Per-Session Fixed</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border font-semibold text-primary">
                  <span>Net Paid (Bank)</span>
                  <span>LKR 24,000.00</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-serif text-base font-semibold text-text-main">
                Monthly Financial Summary
              </h3>
              <p className="text-xs text-text-muted leading-relaxed">
                Report totals match your Fee Collection and Teacher Salary screens down to the rupee, ready to export as a clean A4 PDF.
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-[6px] border border-border">
                  <div className="text-text-muted">Fees Collected</div>
                  <div className="font-semibold text-sm text-primary mt-1">LKR 248,500</div>
                </div>
                <div className="p-3 rounded-[6px] border border-border">
                  <div className="text-text-muted">Teacher Salaries</div>
                  <div className="font-semibold text-sm text-text-main mt-1">LKR 112,000</div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
