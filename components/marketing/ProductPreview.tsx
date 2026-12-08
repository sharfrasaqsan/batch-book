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
      className="p-0 overflow-hidden bg-surface border-border shadow-[0_14px_36px_-14px_rgba(28,31,35,0.14)]"
      aria-label="Product preview"
    >
      {/* Browser / App Frame Bar */}
      <div className="px-3.5 py-2 bg-background border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-border" />
          <span className="w-2.5 h-2.5 rounded-full bg-border" />
          <span className="w-2.5 h-2.5 rounded-full bg-border" />
        </div>
        <div className="px-2.5 py-0.5 rounded-[4px] bg-surface border border-border text-[10px] font-mono text-text-muted truncate">
          /owner • Royal Tutorial College
        </div>
        <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[10px] font-medium inline-flex items-center gap-1.5 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden="true" />
          <ShieldCheck className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
          Owner
        </span>
      </div>

      {/* App Shell Split: Mini Sidebar + Main Canvas */}
      <div className="grid grid-cols-1 sm:grid-cols-12">
        {/* Mini Sidebar (mirrors OwnerShell) */}
        <div className="hidden sm:flex sm:col-span-4 flex-col justify-between bg-surface border-r border-border p-3">
          <div className="space-y-1">
            <div className="px-2 py-1.5 mb-2 rounded-[4px] bg-background border border-border flex items-center justify-between text-[10px]">
              <span className="text-text-muted">Academic Year</span>
              <span className="font-semibold text-primary tabular-nums">2026</span>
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
                      ? "bg-primary-soft text-primary font-medium"
                      : "text-text-muted"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
          <div className="pt-3 mt-4 border-t border-border text-[10px] text-text-muted">
            Grades 1–13 • LKR
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <div className="sm:col-span-8 p-3.5 bg-background space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-[6px] bg-surface border border-border">
              <div className="text-[10px] text-text-muted">Classes</div>
              <div className="text-sm font-semibold text-text-main tabular-nums mt-0.5">14</div>
            </div>
            <div className="p-2 rounded-[6px] bg-surface border border-border">
              <div className="text-[10px] text-text-muted">Collected</div>
              <div className="text-sm font-semibold text-primary tabular-nums mt-0.5">
                LKR 248,500
              </div>
            </div>
            <div className="p-2 rounded-[6px] bg-surface border border-border">
              <div className="text-[10px] text-text-muted">Pending</div>
              <div className="text-sm font-semibold text-warning-text tabular-nums mt-0.5">
                LKR 32,000
              </div>
            </div>
          </div>

          {/* 1. Timetable Clash Refusal */}
          <div className="p-3 rounded-[6px] border border-danger-border bg-danger-bg">
            <div className="flex items-start gap-2">
              <AlertCircle
                className="w-4 h-4 text-danger-text shrink-0 mt-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-danger-text">
                  Timetable Clash Refused
                </div>
                <p className="text-[11.5px] text-text-main mt-0.5 leading-snug">
                  Mr Perera already teaches Grade 8 Science on Tuesday 4:00 to 5:00 pm.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Teacher Salary Card */}
          <div className="p-3 rounded-[6px] border border-border bg-surface">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-text-main truncate">
                Salary — Grade 10 Maths
              </span>
              <span className="px-2 py-0.5 rounded-[4px] bg-primary-soft text-primary text-[10px] font-medium tabular-nums shrink-0">
                5 of 8 sessions
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-border flex items-baseline justify-between text-[11.5px]">
              <span className="text-text-muted">Calculated payout</span>
              <span className="font-semibold text-text-main tabular-nums">LKR 24,000</span>
            </div>
          </div>

          {/* 3. Fee Status Row */}
          <div className="p-3 rounded-[6px] border border-border bg-surface">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <div className="min-w-0">
                <div className="font-medium text-text-main">Amaya Silva</div>
                <div className="text-[10.5px] text-text-muted tabular-nums truncate">
                  Grade 10 Maths • #2026-0142
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[10px] font-semibold shrink-0">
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
