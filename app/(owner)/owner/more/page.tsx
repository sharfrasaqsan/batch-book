"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { performSignOut } from "@/lib/client-auth";
import { OwnerShell, invalidateOwnerShellAuthCache } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import {
  Building2,
  GraduationCap,
  CalendarPlus,
  LogOut,
  Download,
  ChevronRight,
  ShieldCheck,
  Users,
  BookOpen,
  Inbox,
  FileSpreadsheet,
  Globe,
  MessageSquare,
  CheckCircle2,
  Edit2,
  CreditCard,
} from "lucide-react";

const adminSections = [
  {
    title: "Teachers & Faculty",
    subtitle: "Register teachers, manage logins & subject assignments",
    href: "/owner/teachers",
    icon: Users,
    category: "Academic Staff",
  },
  {
    title: "Student Directory",
    subtitle: "Permanent student records, grade rosters & admission fees",
    href: "/owner/students",
    icon: GraduationCap,
    category: "Admissions",
  },
  {
    title: "Reports & Financials",
    subtitle: "Student payments, pending fees, teacher salary & monthly summary",
    href: "/owner/reports",
    icon: FileSpreadsheet,
    category: "Accounting",
  },
  {
    title: "Correction Requests",
    subtitle: "Review and resolve teacher requests for locked sessions",
    href: "/owner/requests",
    icon: Inbox,
    category: "Attendance",
  },
  {
    title: "College Profile",
    subtitle: "Name, logo, address, phone, email & operational hours",
    href: "/owner/more/college",
    icon: Building2,
    category: "Institution",
  },
  {
    title: "Subscription & Billing",
    subtitle: "Plan, renewal dates, bank details & payment receipts",
    href: "/owner/more/subscription",
    icon: CreditCard,
    category: "Billing",
  },
  {
    title: "Grades & Subjects",
    subtitle: "Manage grade levels (1-13) and curriculum subjects",
    href: "/owner/more/academic",
    icon: BookOpen,
    category: "Curriculum",
  },
  {
    title: "Start Next Year",
    subtitle: "Advance student grades and archive finished batches",
    href: "/owner/more/next-year",
    icon: CalendarPlus,
    category: "Academic Cycle",
  },
  {
    title: "Switch College",
    subtitle: "Switch to another college where you have a membership",
    href: "/choose-college",
    icon: Building2,
    category: "Workspace",
  },
  {
    title: "Change Password",
    subtitle: "Update your account login password",
    href: "/reset-password",
    icon: ShieldCheck,
    category: "Security",
  },
  {
    title: "Owner Profile & Teaching",
    subtitle: "Manage owner account and enable/disable Owner Teaching Mode",
    href: "/owner/more/profile",
    icon: ShieldCheck,
    category: "Account",
  },
];

export default function OwnerMorePage() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  // Owner Teaching Mode state
  const [teachingLoading, setTeachingLoading] = useState(true);
  const [teachingSaving, setTeachingSaving] = useState(false);
  const [isTeacher, setIsTeacher] = useState(false);
  const [teacherName, setTeacherName] = useState("");
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  // Institution Defaults state
  const [instLoading, setInstLoading] = useState(true);
  const [instEditing, setInstEditing] = useState(false);
  const [instSaving, setInstSaving] = useState(false);
  const [currency, setCurrency] = useState("LKR (Rupee)");
  const [timezone, setTimezone] = useState("Asia/Colombo");
  const [maxRooms, setMaxRooms] = useState(3);
  const [draftCurrency, setDraftCurrency] = useState("LKR (Rupee)");
  const [draftTimezone, setDraftTimezone] = useState("Asia/Colombo");
  const [draftMaxRooms, setDraftMaxRooms] = useState("3");
  const [exportYears, setExportYears] = useState<Array<{ id: string; label: string }>>([]);
  const [exportYear, setExportYear] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const [tmRes, instRes, yrsRes] = await Promise.all([
          fetch("/api/owner/teaching-mode"),
          fetch("/api/owner/settings/institution"),
          fetch("/api/owner/years"),
        ]);
        if (tmRes.ok) {
          const data = await tmRes.json();
          setIsTeacher(Boolean(data.isTeacher));
          setTeacherName(data.teacherName || "");
        }
        if (instRes.ok) {
          const instData = await instRes.json();
          const d = instData.defaults || instData;
          if (d) {
            setCurrency(d.currency || "LKR (Rupee)");
            setTimezone(d.timezone || "Asia/Colombo");
            setMaxRooms(typeof d.maxRooms === "number" ? d.maxRooms : 3);
            setDraftCurrency(d.currency || "LKR (Rupee)");
            setDraftTimezone(d.timezone || "Asia/Colombo");
            setDraftMaxRooms(String(typeof d.maxRooms === "number" ? d.maxRooms : 3));
          }
        }
        if (yrsRes.ok) {
          const yrsData = await yrsRes.json();
          const list = Array.isArray(yrsData.years) ? yrsData.years : [];
          setExportYears(list.map((y: any) => ({ id: y.id, label: y.label })));
          if (yrsData.activeYear) {
            setExportYear(yrsData.activeYear);
          } else if (list[0]?.label) {
            setExportYear(list[0].label);
          }
        }
      } catch {
        // ignore
      } finally {
        setTeachingLoading(false);
        setInstLoading(false);
      }
    }
    loadSettings();
  }, []);

  async function handleSaveInstitutionDefaults(e: React.FormEvent) {
    e.preventDefault();
    if (instSaving) return;
    const parsedRooms = parseInt(draftMaxRooms, 10);
    if (isNaN(parsedRooms) || parsedRooms < 1 || parsedRooms > 20) {
      setToast({ text: "Rooms capacity must be between 1 and 20.", variant: "danger" });
      return;
    }
    setInstSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/owner/settings/institution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: draftCurrency,
          timezone: draftTimezone,
          maxRooms: parsedRooms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update institution defaults.");
      }
      const saved = data.defaults || data;
      setCurrency(saved.currency || "LKR (Rupee)");
      setTimezone(saved.timezone || "Asia/Colombo");
      setMaxRooms(typeof saved.maxRooms === "number" ? saved.maxRooms : parsedRooms);
      setInstEditing(false);
      setToast({ text: "Institution defaults updated.", variant: "success" });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to save institution defaults.", variant: "danger" });
    } finally {
      setInstSaving(false);
    }
  }

  async function handleSaveTeachingMode(nextIsTeacher: boolean) {
    if (teachingSaving) return;
    setTeachingSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/owner/teaching-mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isTeacher: nextIsTeacher,
          enable: nextIsTeacher,
          name: teacherName.trim() || undefined,
          teacherName: teacherName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update teaching mode.");
      }

      setIsTeacher(nextIsTeacher);
      invalidateOwnerShellAuthCache();
      window.dispatchEvent(
        new CustomEvent("owner-teaching-mode-changed", { detail: { isTeacher: nextIsTeacher } })
      );

      setToast({
        text: nextIsTeacher
          ? "Teaching mode enabled. You can now assign classes to yourself and switch to Teacher View."
          : "Teaching mode disabled. Your historical teaching records are preserved.",
        variant: "success",
      });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to save teaching mode.", variant: "danger" });
    } finally {
      setTeachingSaving(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await performSignOut(router);
    } catch (err) {
      console.error("Logout error:", err);
      window.location.replace("/login");
    }
  }

  return (
    <OwnerShell pageTitle="Settings & Tools" maxWidth="wide">
      <PageHeader
        title="College Administration"
        subtitle="Institution profile, academic structure & year management"
      />

      <div className="space-y-6 pb-12">
        {toast && <Toast message={toast.text} variant={toast.variant} />}

        {/* Owner Teaching Mode Card */}
        <Card className="p-4 sm:p-5 border border-border bg-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-sm text-text-main">
                    Owner Teaching Profile
                  </h3>
                  {isTeacher ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary-soft text-primary">
                      <CheckCircle2 className="w-3 h-3" />
                      Active Teacher
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-background text-text-muted">
                      Owner Only
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  Enable this if you also teach classes. You&apos;ll appear in teacher assignment dropdowns and get a one-click <strong>Teacher View</strong> switcher without needing a separate login.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isTeacher && (
                <Link href="/teacher">
                  <Button type="button" variant="secondary" className="text-xs h-9 px-3">
                    <GraduationCap className="w-3.5 h-3.5 mr-1.5" />
                    Open Teacher View
                  </Button>
                </Link>
              )}
              <Button
                type="button"
                variant={isTeacher ? "secondary" : "primary"}
                loading={teachingSaving}
                disabled={teachingLoading || teachingSaving}
                onClick={() => handleSaveTeachingMode(!isTeacher)}
                className="text-xs h-9 px-3.5"
              >
                {isTeacher ? "Disable Teaching Mode" : "I Also Teach Classes"}
              </Button>
            </div>
          </div>

          {isTeacher && !teachingLoading && (
            <div className="mt-4 pt-3 border-t border-border flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 max-w-sm">
                <label className="block text-[11px] font-medium text-text-muted mb-1">
                  Display Name as Teacher
                </label>
                <Input
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="Your name on timetable & classes"
                  className="h-9 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={teachingSaving}
                disabled={teachingSaving || !teacherName.trim()}
                onClick={() => handleSaveTeachingMode(true)}
                className="text-xs h-9 px-3.5 sm:w-auto w-full"
              >
                Update Teacher Name
              </Button>
            </div>
          )}
        </Card>

        {/* 2 to 3 column card grid on tablet and desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {adminSections.map((sec) => (
            <Link key={sec.href} href={sec.href} className="group block">
              <Card className="p-4 h-full flex flex-col justify-between border border-border hover:border-primary hover:bg-background/60 transition-all">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                      <sec.icon className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider bg-background px-2 py-0.5 rounded">
                      {sec.category}
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm text-text-main group-hover:text-primary transition-colors">
                    {sec.title}
                  </h3>
                  <p className="text-xs text-text-muted mt-1 line-clamp-2 leading-relaxed">
                    {sec.subtitle}
                  </p>
                </div>
                <div className="mt-4 pt-2 border-t border-border/60 flex items-center justify-between text-xs font-medium text-primary">
                  <span>Configure</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Card>
            </Link>
          ))}

          {/* Institutional System Defaults Tile */}
          <Card className="p-4 flex flex-col justify-between border border-border bg-white">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider bg-background px-2 py-0.5 rounded">
                    System
                  </span>
                  {!instLoading && !instEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCurrency(currency);
                        setDraftTimezone(timezone);
                        setDraftMaxRooms(String(maxRooms));
                        setInstEditing(true);
                      }}
                      className="p-1 rounded hover:bg-background text-primary cursor-pointer"
                      title="Edit Institution Defaults"
                      aria-label="Edit Institution Defaults"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <h3 className="font-semibold text-sm text-text-main">Institution Defaults</h3>

              {instLoading ? (
                <div className="mt-3 space-y-2.5">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-full" />
                </div>
              ) : instEditing ? (
                <form onSubmit={handleSaveInstitutionDefaults} className="mt-3 space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-text-muted mb-1">
                      Currency
                    </label>
                    <Select
                      value={draftCurrency}
                      onChange={(e) => setDraftCurrency(e.target.value)}
                      disabled={instSaving}
                      className="h-8 text-xs"
                    >
                      <option value="LKR (Rupee)">LKR (Rupee)</option>
                      <option value="USD ($)">USD ($)</option>
                      <option value="GBP (£)">GBP (£)</option>
                      <option value="EUR (€)">EUR (€)</option>
                      <option value="INR (₹)">INR (₹)</option>
                      <option value="AUD (A$)">AUD (A$)</option>
                      <option value="SGD (S$)">SGD (S$)</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-text-muted mb-1">
                      Timezone
                    </label>
                    <Select
                      value={draftTimezone}
                      onChange={(e) => setDraftTimezone(e.target.value)}
                      disabled={instSaving}
                      className="h-8 text-xs"
                    >
                      <option value="Asia/Colombo">Asia/Colombo</option>
                      <option value="Asia/Kolkata">Asia/Kolkata</option>
                      <option value="Asia/Dubai">Asia/Dubai</option>
                      <option value="Asia/Singapore">Asia/Singapore</option>
                      <option value="Europe/London">Europe/London</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="Australia/Sydney">Australia/Sydney</option>
                      <option value="UTC">UTC</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-text-muted mb-1">
                      Rooms Capacity (Max Concurrent Classes)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={draftMaxRooms}
                      onChange={(e) => setDraftMaxRooms(e.target.value)}
                      disabled={instSaving}
                      className="h-8 text-xs"
                    />
                    <p className="text-[11px] text-text-muted mt-1">
                      Number of classrooms available at the same time (1–20). Timetable clash checks enforce this limit.
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={instSaving}
                      onClick={() => setInstEditing(false)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={instSaving}
                      disabled={instSaving}
                      className="h-7 px-3 text-[11px]"
                    >
                      Save
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="mt-2.5 space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-text-muted">Currency</span>
                    <span className="font-semibold text-text-main">{currency}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-text-muted">Timezone</span>
                    <span className="font-semibold text-text-main">{timezone}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-text-muted">Rooms Capacity</span>
                    <span className="font-semibold text-text-main">{maxRooms} Classes Max</span>
                  </div>
                </div>
              )}
            </div>
            {!instEditing && (
              <div className="mt-4 pt-2 border-t border-border/60 flex items-center justify-between text-[11px] text-text-muted">
                <span>Institutional single-college settings</span>
                {!instLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCurrency(currency);
                      setDraftTimezone(timezone);
                      setDraftMaxRooms(String(maxRooms));
                      setInstEditing(true);
                    }}
                    className="text-primary font-medium hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Data Export (CSV) Card */}
        <Card className="p-4 sm:p-5 border border-border bg-white space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-sm text-text-main">
                Export College Data (CSV)
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Download students, classes, enrolments, fee records, and salary records for any academic year.
              </p>
            </div>
            {exportYears.length > 0 && (
              <div className="w-full sm:w-40">
                <Select
                  value={exportYear}
                  onChange={(e) => setExportYear(e.target.value)}
                  aria-label="Export academic year"
                  className="h-9 text-xs"
                >
                  {exportYears.map((y) => (
                    <option key={y.id} value={y.label}>
                      Year {y.label}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {(
              [
                ["students", "Students CSV"],
                ["classes", "Classes CSV"],
                ["enrolments", "Enrolments CSV"],
                ["fees", "Fee Records CSV"],
                ["salaries", "Salary Records CSV"],
              ] as const
            ).map(([type, label]) => (
              <a
                key={type}
                href={`/api/owner/export?type=${type}${exportYear ? `&yearId=${encodeURIComponent(exportYear)}` : ""}`}
                className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary hover:text-primary transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{label}</span>
              </a>
            ))}
          </div>
        </Card>

        {/* Sign Out Card */}
        <div className="flex justify-end pt-2">
          <Button
            type="button"
            variant="secondary"
            loading={signingOut}
            disabled={signingOut}
            onClick={handleSignOut}
            className="w-full sm:w-auto text-xs px-5 h-9"
          >
            {!signingOut && <LogOut className="w-4 h-4 mr-2 text-text-muted" strokeWidth={1.75} />}
            <span>{signingOut ? "Signing out..." : "Sign Out of Owner Account"}</span>
          </Button>
        </div>
      </div>
    </OwnerShell>
  );
}
