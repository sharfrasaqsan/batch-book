import React from "react";
import { Card } from "@/components/ui/Card";
import {
  AlertCircle,
  CheckCircle2,
  Calendar,
  ShieldCheck,
  LayoutDashboard,
  BookOpen,
  CreditCard,
  Wallet,
} from "lucide-react";

export function ProductPreview() {
  return (
    <Card
      className="p-0 overflow-hidden bg-[#FFFFFF] border-[#E4E1DA] shadow-[0_14px_36px_-14px_rgba(28,31,35,0.14)]"
      aria-label="Product preview"
    >
      {/* Browser / App Frame Bar */}
      <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E4E1DA]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#E4E1DA]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#E4E1DA]" />
        </div>
        <div className="px-2.5 py-0.5 rounded-[4px] bg-[#FFFFFF] border border-[#E4E1DA] text-[10px] font-mono text-[#5F6670] truncate">
          /owner • Royal Tutorial College
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[10px] font-medium inline-flex items-center gap-1.5 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1F5C4D] motion-safe:animate-pulse" aria-hidden="true" />
          <ShieldCheck className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
          Owner
        </span>
      </div>

      {/* App Shell Split: Mini Sidebar + Main Canvas */}
      <div className="grid grid-cols-1 sm:grid-cols-12">
        {/* Mini Sidebar (mirrors OwnerShell) */}
        <div className="hidden sm:flex sm:col-span-4 flex-col justify-between bg-[#FFFFFF] border-r border-[#E4E1DA] p-3">
          <div className="space-y-1">
            <div className="px-2 py-1.5 mb-2 rounded-[4px] bg-[#FAF9F6] border border-[#E4E1DA] flex items-center justify-between text-[10px]">
              <span className="text-[#5F6670]">Academic Year</span>
              <span className="font-semibold text-[#1F5C4D] tabular-nums">2026</span>
            </div>
            {[
              { label: "Dashboard", icon: LayoutDashboard, active: true },
              { label: "Classes", icon: BookOpen, active: false },
              { label: "Timetable", icon: Calendar, active: false },
              { label: "Fees", icon: CreditCard, active: false },
              { label: "Salary", icon: Wallet, active: false },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`px-2.5 py-1.5 rounded-[4px] flex items-center gap-2 text-[11px] ${
                    item.active
                      ? "bg-[#E6F0EC] text-[#1F5C4D] font-medium"
                      : "text-[#5F6670]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
          <div className="pt-3 mt-4 border-t border-[#E4E1DA] text-[10px] text-[#5F6670]">
            Grades 1–13 • LKR
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <div className="sm:col-span-8 p-3.5 bg-[#FAF9F6] space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
              <div className="text-[10px] text-[#5F6670]">Classes</div>
              <div className="text-sm font-semibold text-[#1C1F23] tabular-nums mt-0.5">14</div>
            </div>
            <div className="p-2 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
              <div className="text-[10px] text-[#5F6670]">Collected</div>
              <div className="text-sm font-semibold text-[#1F5C4D] tabular-nums mt-0.5">
                LKR 248,500
              </div>
            </div>
            <div className="p-2 rounded-[6px] bg-[#FFFFFF] border border-[#E4E1DA]">
              <div className="text-[10px] text-[#5F6670]">Pending</div>
              <div className="text-sm font-semibold text-[#9A5B00] tabular-nums mt-0.5">
                LKR 32,000
              </div>
            </div>
          </div>

          {/* 1. Timetable Clash Refusal */}
          <div className="p-3 rounded-[6px] border border-[#F5C7C3] bg-[#FFF8F6]">
            <div className="flex items-start gap-2">
              <AlertCircle
                className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A32A2A]">
                  Timetable Clash Refused
                </div>
                <p className="text-[11.5px] text-[#1C1F23] mt-0.5 leading-snug">
                  Mr Perera already teaches Grade 8 Science on Tuesday 4:00 to 5:00 pm.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Teacher Salary Card */}
          <div className="p-3 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[#1C1F23] truncate">
                Salary — Grade 10 Maths
              </span>
              <span className="px-2 py-0.5 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[10px] font-medium tabular-nums shrink-0">
                5 of 8 sessions
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-[#E4E1DA] flex items-baseline justify-between text-[11.5px]">
              <span className="text-[#5F6670]">Calculated payout</span>
              <span className="font-semibold text-[#1C1F23] tabular-nums">LKR 24,000</span>
            </div>
          </div>

          {/* 3. Fee Status Row */}
          <div className="p-3 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <div className="min-w-0">
                <div className="font-medium text-[#1C1F23]">Amaya Silva</div>
                <div className="text-[10.5px] text-[#5F6670] tabular-nums truncate">
                  Grade 10 Maths • #2026-0142
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[10px] font-semibold shrink-0">
                <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                Paid (Cash)
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
