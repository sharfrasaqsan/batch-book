"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Users,
  GraduationCap,
  BookOpen,
  ChevronRight,
  ArrowUpRight,
  Calendar,
  CreditCard,
  Banknote,
  AlertCircle,
  Clock,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

interface DashboardData {
  selectedYear: string;
  studentCount: number;
  classCount: number;
  teacherCount: number;
  pendingRequestCount: number;
  todaySessions: Array<{
    id: string;
    startTime?: string;
    endTime?: string;
    subject?: string;
    className?: string;
    grade?: string;
    teacherName?: string;
  }>;
  onboarding?: {
    hasYear: boolean;
    hasGradesAndSubjects: boolean;
    hasTeachers: boolean;
    hasClasses: boolean;
    hasEnrolments: boolean;
    hasTimetable: boolean;
  };
}

interface OverviewSubscription {
  planName: string;
  billingCycle: "monthly" | "yearly" | "one_time";
  accessState: "trial" | "active" | "grace" | "locked" | "suspended" | "complimentary";
  isComplimentary: boolean;
  isLifetime?: boolean;
  trialEndsOn: string | null;
  paidThrough: string | null;
  effectiveEndDate: string | null;
  daysLeft: number | null;
}

export default function OwnerHomePage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<OverviewSubscription | null>(null);
  const [subPaidOn, setSubPaidOn] = useState<string | null>(null);
  const currentYearNum = new Date().getFullYear();
  const [setupYear, setSetupYear] = useState(String(currentYearNum));
  const [creatingYear, setCreatingYear] = useState(false);
  const [yearSetupError, setYearSetupError] = useState("");
  const [data, setData] = useState<DashboardData>({
    selectedYear: "",
    studentCount: 0,
    classCount: 0,
    teacherCount: 0,
    pendingRequestCount: 0,
    todaySessions: [],
  });

  const loadDashboard = useCallback(async (yearOverride?: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const url = yearOverride
        ? `/api/owner/dashboard?year=${encodeURIComponent(yearOverride)}`
        : "/api/owner/dashboard";
      const [res, subRes] = await Promise.all([
        fetch(url),
        fetch("/api/owner/subscription").catch(() => null),
      ]);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load dashboard statistics.");
      }
      setData({
        ...json,
        selectedYear: json.selectedYear || json.yearId || "",
        studentCount: json.studentCount ?? json.studentsCount ?? 0,
        classCount: json.classCount ?? json.classesCount ?? 0,
        teacherCount: json.teacherCount ?? json.teachersCount ?? 0,
        pendingRequestCount: json.pendingRequestCount ?? json.pendingRequestsCount ?? 0,
      });
      const ob = json.onboarding;
      if (
        ob &&
        !(
          ob.hasYear &&
          ob.hasGradesAndSubjects &&
          ob.hasTeachers &&
          ob.hasClasses &&
          ob.hasEnrolments &&
          ob.hasTimetable
        )
      ) {
        window.dispatchEvent(new CustomEvent("bb-auto-open-owner-guide"));
      }
      if (subRes && subRes.ok) {
        const subJson = await subRes.json();
        setSubscription(subJson.subscription || null);
        const firstPay = Array.isArray(subJson.payments)
          ? subJson.payments.find((p: any) => !p.isReversal)
          : null;
        setSubPaidOn(firstPay?.paidOn || null);
      }
    } catch (err: any) {
      console.warn("Failed to load dashboard statistics:", err);
      setLoadError(err.message || "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    const onYearChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ year?: string }>).detail;
      loadDashboard(detail?.year);
    };
    window.addEventListener("tcm-year-changed", onYearChanged);
    return () => window.removeEventListener("tcm-year-changed", onYearChanged);
  }, [loadDashboard]);

  async function handleCreateFirstYear(e: React.FormEvent) {
    e.preventDefault();
    setYearSetupError("");
    const trimmed = setupYear.trim();
    if (!/^\d{4}$/.test(trimmed)) {
      setYearSetupError("Please enter a valid 4-digit academic year (e.g. 2026).");
      return;
    }
    setCreatingYear(true);
    try {
      const res = await fetch("/api/owner/years", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create academic year.");
      }
      window.location.reload();
    } catch (err: any) {
      setYearSetupError(err?.message || "Failed to create academic year.");
      setCreatingYear(false);
    }
  }

  const todayName = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Asia/Colombo",
  }).format(new Date());

  const {
    selectedYear,
    studentCount,
    classCount,
    teacherCount,
    pendingRequestCount,
    todaySessions,
  } = data;

  return (
    <OwnerShell pageTitle="College Dashboard" maxWidth="wide">
      {loading ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-7 w-52" />
              <Skeleton variant="text" className="w-80 max-w-full" />
            </div>
            <Skeleton className="h-8 w-28" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="p-4 h-[108px] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <Skeleton variant="text" className="w-20" />
                  <Skeleton className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-7 w-12" />
                  <Skeleton variant="text" className="w-24" />
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <Card className="p-5 space-y-3">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </Card>
            </div>
            <div className="lg:col-span-5">
              <Card className="p-5 space-y-3">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </Card>
            </div>
          </div>
        </div>
      ) : loadError ? (
        <ErrorState
          title="Could not load dashboard"
          message={loadError}
          onRetry={() => loadDashboard()}
        />
      ) : (data.onboarding ? !data.onboarding.hasYear : !selectedYear) ? (
        <div className="max-w-lg mx-auto py-8">
          <Card className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <h1 className="font-serif text-xl font-bold text-text-main">
                  Select Starting Academic Year
                </h1>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  Before creating classes, enrolling students, or building timetables, choose your college&apos;s active academic year.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateFirstYear} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[currentYearNum - 1, currentYearNum, currentYearNum + 1].map((yr) => {
                  const str = String(yr);
                  const active = setupYear === str;
                  return (
                    <button
                      key={str}
                      type="button"
                      onClick={() => setSetupYear(str)}
                      className={`px-3.5 py-2 rounded-[6px] border text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface text-text-main border-border hover:border-primary"
                      }`}
                    >
                      {str}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="first-academic-year"
                  className="block text-xs font-medium text-text-main mb-1.5"
                >
                  Academic Year
                </label>
                <Input
                  id="first-academic-year"
                  value={setupYear}
                  onChange={(e) => setSetupYear(e.target.value)}
                  placeholder="2026"
                  maxLength={4}
                  required
                />
              </div>

              {yearSetupError && (
                <div className="p-2.5 rounded-[6px] bg-danger-bg border border-danger-border text-danger-text text-xs">
                  {yearSetupError}
                </div>
              )}

              <Button type="submit" fullWidth loading={creatingYear}>
                Start Academic Year {setupYear || ""}
              </Button>
            </form>
          </Card>
        </div>
      ) : (
        <>
          <PageHeader
            title={`Academic Year ${selectedYear}`}
            subtitle="Institution operations, live class schedules & quick management actions"
            action={
              <div className="flex items-center gap-2">
                <Link href="/owner/fees">
                  <Button variant="primary" className="gap-1.5 text-xs h-9">
                    <CreditCard className="w-4 h-4" strokeWidth={1.75} />
                    <span>Collect Fees</span>
                  </Button>
                </Link>
              </div>
            }
          />
          <div className="space-y-6">
          {/* Subscription Plan & Blinking Days Remaining Strip */}
          {subscription && (
            <Link href="/owner/more/subscription" className="block">
              <Card
                className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                  subscription.accessState === "locked" || subscription.accessState === "suspended"
                    ? "border-danger-border bg-danger-bg/70 hover:border-danger-text"
                    : subscription.accessState === "grace" ||
                      (subscription.daysLeft !== null && subscription.daysLeft <= 7)
                    ? "border-warning-border bg-warning-bg/70 hover:border-warning-text"
                    : "border-primary/30 bg-primary-soft/60 hover:border-primary"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span
                      className={`motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        subscription.accessState === "locked" ||
                        subscription.accessState === "suspended"
                          ? "bg-danger-text"
                          : subscription.accessState === "grace" ||
                            (subscription.daysLeft !== null && subscription.daysLeft <= 7)
                          ? "bg-warning-text"
                          : "bg-primary"
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        subscription.accessState === "locked" ||
                        subscription.accessState === "suspended"
                          ? "bg-danger-text"
                          : subscription.accessState === "grace" ||
                            (subscription.daysLeft !== null && subscription.daysLeft <= 7)
                          ? "bg-warning-text"
                          : "bg-primary"
                      }`}
                    />
                  </span>
                  <div className="text-xs sm:text-sm text-text-main truncate">
                    <span className="font-semibold">{subscription.planName} Plan</span>
                    <span className="text-text-muted mx-1.5">&bull;</span>
                    <span className="capitalize text-text-muted">
                      {subscription.accessState === "trial"
                        ? "Free Trial"
                        : subscription.billingCycle === "one_time"
                        ? "One-time"
                        : subscription.billingCycle}
                    </span>
                    {subscription.isLifetime && subPaidOn && (
                      <>
                        <span className="text-text-muted mx-1.5">&bull;</span>
                        <span className="text-text-muted tabular-nums">Paid {subPaidOn}</span>
                      </>
                    )}
                    {(subscription.paidThrough || subscription.trialEndsOn) &&
                      !subscription.isComplimentary &&
                      !subscription.isLifetime && (
                        <>
                          <span className="text-text-muted mx-1.5">&bull;</span>
                          <span className="text-text-muted tabular-nums">
                            {subscription.accessState === "grace" ? "Grace ends" : "Valid until"}{" "}
                            {subscription.accessState === "grace"
                              ? subscription.effectiveEndDate
                              : subscription.paidThrough || subscription.trialEndsOn}
                          </span>
                        </>
                      )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`motion-safe:animate-pulse px-2.5 py-1 rounded-[4px] text-xs font-semibold tabular-nums ${
                      subscription.accessState === "locked" ||
                      subscription.accessState === "suspended"
                        ? "bg-danger-text text-on-primary"
                        : subscription.accessState === "grace" ||
                          (subscription.daysLeft !== null && subscription.daysLeft <= 7)
                        ? "bg-warning-text text-surface"
                        : "bg-primary text-on-primary"
                    }`}
                  >
                    {subscription.isComplimentary
                      ? "Complimentary (Unlimited)"
                      : subscription.isLifetime
                      ? "Lifetime access"
                      : subscription.daysLeft !== null
                      ? subscription.daysLeft <= 0
                        ? "Expired — Renew Now"
                        : `${subscription.daysLeft} day${subscription.daysLeft === 1 ? "" : "s"} left`
                      : "Active"}
                  </span>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </div>
              </Card>
            </Link>
          )}

          {/* First-run Owner Onboarding Checklist (auto-hides once complete) */}
          {data.onboarding &&
            !(
              data.onboarding.hasYear &&
              data.onboarding.hasGradesAndSubjects &&
              data.onboarding.hasTeachers &&
              data.onboarding.hasClasses &&
              data.onboarding.hasEnrolments &&
              data.onboarding.hasTimetable
            ) && (
              <Card className="p-4 sm:p-5 border border-primary/30 bg-background">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="font-serif text-base font-semibold text-text-main">
                      College Setup Checklist
                    </h2>
                    <p className="text-xs text-text-muted">
                      Complete these 6 steps to launch your college workspace. This card disappears automatically when done.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    {
                      done: data.onboarding.hasYear,
                      label: "Create academic year",
                      href: "/owner/more/next-year",
                    },
                    {
                      done: data.onboarding.hasGradesAndSubjects,
                      label: "Add grades & subjects",
                      href: "/owner/more/academic",
                    },
                    {
                      done: data.onboarding.hasTeachers,
                      label: "Add teachers",
                      href: "/owner/teachers",
                    },
                    {
                      done: data.onboarding.hasClasses,
                      label: "Create classes",
                      href: "/owner/classes",
                    },
                    {
                      done: data.onboarding.hasEnrolments,
                      label: "Enrol students",
                      href: "/owner/students",
                    },
                    {
                      done: data.onboarding.hasTimetable,
                      label: "Build the timetable",
                      href: "/owner/timetable",
                    },
                  ].map((step) => (
                    <Link
                      key={step.href}
                      href={step.href}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[6px] border text-xs transition-colors ${
                        step.done
                          ? "border-primary/30 bg-primary-soft/60 text-primary"
                          : "border-border bg-surface text-text-main hover:border-primary"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            step.done ? "text-primary" : "text-text-muted/50"
                          }`}
                        />
                        <span className={step.done ? "line-through opacity-80" : ""}>
                          {step.label}
                        </span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" />
                    </Link>
                  ))}
                </div>
              </Card>
            )}

          {/* 1. 4 Summary Tiles in a row on Desktop (2x2 on Mobile/Tablet) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Tile 1: Students */}
            <Link href="/owner/students">
              <Card className="p-4 hover:border-primary transition-colors cursor-pointer group h-full flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                    Students
                  </span>
                  <div className="w-8 h-8 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                    <GraduationCap className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-text-main tabular-nums">
                    {studentCount}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5 flex items-center justify-between">
                    <span>Enrolled &amp; Active</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                  </div>
                </div>
              </Card>
            </Link>

            {/* Tile 2: Classes */}
            <Link href="/owner/classes">
              <Card className="p-4 hover:border-primary transition-colors cursor-pointer group h-full flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                    Classes
                  </span>
                  <div className="w-8 h-8 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                    <BookOpen className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-text-main tabular-nums">
                    {classCount}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5 flex items-center justify-between">
                    <span>Grade + Subject Units</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                  </div>
                </div>
              </Card>
            </Link>

            {/* Tile 3: Teaching Faculty */}
            <Link href="/owner/teachers">
              <Card className="p-4 hover:border-primary transition-colors cursor-pointer group h-full flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                    Teachers
                  </span>
                  <div className="w-8 h-8 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Users className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-text-main tabular-nums">
                    {teacherCount}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5 flex items-center justify-between">
                    <span>Active Instructors</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                  </div>
                </div>
              </Card>
            </Link>

            {/* Tile 4: Pending Actions */}
            <Link href="/owner/requests">
              <Card className="p-4 hover:border-primary transition-colors cursor-pointer group h-full flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                    Attention
                  </span>
                  <div className="w-8 h-8 rounded-[6px] bg-warning-bg text-warning-text flex items-center justify-center group-hover:scale-105 transition-transform">
                    <AlertCircle className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-text-main tabular-nums">
                    {pendingRequestCount}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5 flex items-center justify-between">
                    <span>Correction Requests</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                  </div>
                </div>
              </Card>
            </Link>
          </div>

          {/* 2. Side-by-side on Desktop: Today's Classes & Needs Attention */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (7 cols): Today's Scheduled Classes */}
            <div className="lg:col-span-7 space-y-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      <CardTitle>Today&apos;s Classes ({todayName})</CardTitle>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">
                      Weekly recurring timetable slots scheduled for today
                    </p>
                  </div>
                  <Link
                    href="/owner/timetable"
                    className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <span>Full Timetable</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </CardHeader>

                {todaySessions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-text-muted">
                    <Calendar className="w-8 h-8 text-text-muted/50 mx-auto mb-2" />
                    <p className="font-medium text-text-main">No regular classes scheduled for {todayName}</p>
                    <p className="mt-0.5">Check the full weekly timetable to view slots on other weekdays.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border text-xs">
                    {todaySessions.map((session) => (
                      <div
                        key={session.id}
                        className="py-3 flex items-center justify-between hover:bg-background/80 transition-colors px-1"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] font-semibold text-primary bg-primary-soft px-2 py-1 rounded">
                            {session.startTime} - {session.endTime}
                          </span>
                          <div>
                            <div className="font-semibold text-text-main">
                              {session.subject || session.className || "Class"}
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {session.grade} &bull; Teacher: {session.teacherName || "Assigned"}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-text-muted bg-background border border-border px-2 py-0.5 rounded">
                          Weekly Slot
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Quick Financial Summary Card */}
              <Card className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-text-main flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-primary" />
                      <span>Monthly Financial Reports &amp; Statements</span>
                    </h3>
                    <p className="text-xs text-text-muted mt-0.5">
                      Track collected student fees, pending balances, and verified teacher payroll.
                    </p>
                  </div>
                  <Link
                    href="/owner/reports"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] border border-border bg-surface hover:bg-background text-xs font-medium text-text-main shrink-0"
                  >
                    <span>Open Reports</span>
                    <ArrowRight className="w-3.5 h-3.5 text-primary" />
                  </Link>
                </div>
              </Card>
            </div>

            {/* Right Column (5 cols): Needs Attention & Fast Operations */}
            <div className="lg:col-span-5 space-y-4">
              {/* Needs Attention Card */}
              <Card>
                <CardHeader className="pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-warning-text" />
                    <CardTitle>Needs Attention</CardTitle>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    Items requiring owner review or immediate action
                  </p>
                </CardHeader>

                <div className="divide-y divide-border text-xs">
                  {pendingRequestCount > 0 ? (
                    <Link
                      href="/owner/requests"
                      className="py-3 flex items-center justify-between hover:bg-background transition-colors px-1"
                    >
                      <div>
                        <div className="font-semibold text-text-main">
                          {pendingRequestCount} Session Correction {pendingRequestCount === 1 ? "Request" : "Requests"}
                        </div>
                        <div className="text-[11px] text-warning-text">
                          Teachers requesting status changes for locked sessions
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-text-muted" />
                    </Link>
                  ) : (
                    <div className="py-3 flex items-center gap-2 text-primary px-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>All correction requests resolved</span>
                    </div>
                  )}

                  <Link
                    href="/owner/fees"
                    className="py-3 flex items-center justify-between hover:bg-background transition-colors px-1"
                  >
                    <div>
                      <div className="font-semibold text-text-main">Unpaid Student Tuition Fees</div>
                      <div className="text-[11px] text-text-muted">Review and record pending student fee settlements</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-muted" />
                  </Link>

                  <Link
                    href="/owner/salary"
                    className="py-3 flex items-center justify-between hover:bg-background transition-colors px-1"
                  >
                    <div>
                      <div className="font-semibold text-text-main">Monthly Teacher Payroll</div>
                      <div className="text-[11px] text-text-muted">Review ready classes and issue consolidated invoices</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-muted" />
                  </Link>
                </div>
              </Card>

              {/* Quick Setup & Profile Navigation */}
              <Card>
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-xs uppercase tracking-wider text-text-muted">
                    System Quick Links
                  </CardTitle>
                </CardHeader>
                <div className="divide-y divide-border text-xs">
                  <Link
                    href="/owner/more/public-site"
                    className="py-2.5 flex items-center justify-between hover:text-primary transition-colors"
                  >
                    <span>Public Site Editor &amp; Teacher Visibility</span>
                    <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                  </Link>
                  <Link
                    href="/owner/more/academic"
                    className="py-2.5 flex items-center justify-between hover:text-primary transition-colors"
                  >
                    <span>Academic Curriculum (Grades 1-13 &amp; Subjects)</span>
                    <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                  </Link>
                  <Link
                    href="/owner/more/college"
                    className="py-2.5 flex items-center justify-between hover:text-primary transition-colors"
                  >
                    <span>College Name, Address &amp; Opening Hours</span>
                    <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </div>
        </>
      )}
    </OwnerShell>
  );
}
