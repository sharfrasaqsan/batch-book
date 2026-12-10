"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { Pagination } from "@/components/ui/Pagination";
import { buildCollegePublicUrl } from "@/lib/tenant-domain";
import {
  Building2,
  Plus,
  Search,
  ChevronRight,
  Users,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
} from "lucide-react";

interface CollegeSummary {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  status: "active" | "suspended";
  publicSiteEnabled?: boolean;
  createdAt: string;
  owners: Array<{ userId: string; name: string; email: string }>;
  teacherCount: number;
  studentCount: number;
}

interface PlatformSummary {
  totalColleges: number;
  activeColleges: number;
  suspendedColleges: number;
  totalTeachers: number;
  totalStudents: number;
}

interface CronHealth {
  lastRunAt: string | null;
  processedColleges: number;
  failedColleges: number;
  failures: Array<{ collegeId: string; collegeName: string; error: string }>;
}

export function PlatformCollegesClient({ adminEmail }: { adminEmail: string }) {
  const [colleges, setColleges] = useState<CollegeSummary[]>([]);
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [cronHealth, setCronHealth] = useState<CronHealth | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [timezone, setTimezone] = useState("Asia/Colombo");
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [plans, setPlans] = useState<Array<{ id: string; name: string; priceMonthly: number; priceYearly: number; active: boolean }>>([]);
  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [startMode, setStartMode] = useState<"trial" | "complimentary">("trial");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadColleges = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const url = q
        ? `/api/platform/colleges?q=${encodeURIComponent(q)}`
        : "/api/platform/colleges";
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load colleges.");
      setColleges(data.colleges || []);
      if (data.summary) setSummary(data.summary);
      if (data.cronHealth) setCronHealth(data.cronHealth);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load colleges.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadColleges();
    fetch("/api/platform/plans")
      .then((r) => (r.ok ? r.json() : { plans: [] }))
      .then((d) => {
        const activePlans = (d.plans || []).filter((p: any) => p.active);
        setPlans(activePlans);
        if (activePlans.length > 0) setPlanId(activePlans[0].id);
      })
      .catch(() => {});
  }, [loadColleges]);

  function handleNameChange(val: string) {
    setName(val);
    const autoSlug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(autoSlug);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/platform/colleges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          timezone,
          ownerFullName,
          ownerEmail,
          ...(ownerPassword.trim() ? { ownerPassword: ownerPassword.trim() } : {}),
          ...(planId ? { planId } : {}),
          billingCycle,
          startMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create college.");
      setToast({ text: `Created "${data.college.name}" successfully.`, variant: "success" });
      setCreateOpen(false);
      setName("");
      setSlug("");
      setOwnerFullName("");
      setOwnerEmail("");
      setOwnerPassword("");
      setShowOwnerPassword(false);
      await loadColleges(search);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to create college.", variant: "danger" });
    } finally {
      setCreating(false);
    }
  }

  const filteredColleges = colleges.filter((c) =>
    statusFilter === "all" ? true : c.status === statusFilter
  );

  return (
    <PlatformShell pageTitle="Colleges" adminEmail={adminEmail}>
      <PageHeader
        title="Colleges"
        subtitle="Manage tenant colleges, owners, and active status."
        action={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Create College
          </Button>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <Card className="p-4">
            <div className="text-xs text-text-muted">Total Colleges</div>
            <div className="text-2xl font-bold text-text-main tabular-nums mt-1">{summary.totalColleges}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Active / Suspended</div>
            <div className="text-2xl font-bold tabular-nums mt-1">
              <span className="text-primary">{summary.activeColleges}</span>
              <span className="text-sm font-normal text-text-muted mx-1">/</span>
              <span className="text-danger-text">{summary.suspendedColleges}</span>
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Total Teachers</div>
            <div className="text-2xl font-bold text-text-main tabular-nums mt-1">{summary.totalTeachers}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Total Students</div>
            <div className="text-2xl font-bold text-text-main tabular-nums mt-1">{summary.totalStudents}</div>
          </Card>
        </div>
      )}

      {cronHealth && (
        <Card className="p-3.5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs">
            {!cronHealth.lastRunAt ? (
              <>
                <Clock className="w-4 h-4 text-text-muted shrink-0" />
                <span className="text-text-muted">
                  Daily Cron: No runs recorded yet.
                </span>
              </>
            ) : cronHealth.failedColleges > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 text-danger-text shrink-0" />
                <span className="text-danger-text font-medium">
                  Daily Cron: {cronHealth.failedColleges} of {cronHealth.processedColleges} colleges failed
                </span>
                <span className="text-text-muted">
                  ({cronHealth.failures.map((f) => f.collegeName).join(", ")})
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium text-primary">
                  Daily Cron Healthy
                </span>
                <span className="text-text-muted">
                  — {cronHealth.processedColleges} college{cronHealth.processedColleges === 1 ? "" : "s"} processed
                </span>
              </>
            )}
          </div>
          {cronHealth.lastRunAt && (
            <div className="text-[11px] text-text-muted shrink-0">
              Last run: {new Date(cronHealth.lastRunAt).toLocaleString()}
            </div>
          )}
        </Card>
      )}

      <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => {
              const v = e.target.value;
              setSearch(v);
              loadColleges(v);
            }}
            placeholder="Search by college name, slug, or owner..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(["all", "active", "suspended"] as const).map((status) => (
            <Button
              key={status}
              type="button"
              size="sm"
              variant={statusFilter === status ? "primary" : "secondary"}
              onClick={() => {
                setStatusFilter(status);
                setCurrentPage(1);
              }}
            >
              {status === "all" ? "All" : status === "active" ? "Active" : "Suspended"}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full rounded-[6px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
        </div>
      ) : filteredColleges.length === 0 ? (
        <Card className="p-8 text-center text-sm text-text-muted">
          No colleges found.
        </Card>
      ) : (
        <>
          <div className="grid gap-3">
            {filteredColleges
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map((c) => (
            <Link key={c.id} href={`/platform/colleges/${c.id}`}>
              <Card className="p-4 hover:border-primary transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-[6px] bg-primary-soft border border-primary/30 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-text-main">
                        {c.name}
                      </span>
                      <span className="text-xs font-mono text-text-muted">
                        {buildCollegePublicUrl(c.slug).replace(/^https?:\/\//, "")}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          c.status === "active"
                            ? "bg-primary-soft text-primary"
                            : "bg-danger-bg text-danger-text"
                        }`}
                      >
                        {c.status}
                      </span>
                      {c.publicSiteEnabled && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-soft text-primary">
                          Public Site ON
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-text-muted mt-1">
                      Owners:{" "}
                      {c.owners.length > 0
                        ? c.owners.map((o) => `${o.name} (${o.email})`).join(", ")
                        : "None"}
                    </div>
                    <div className="text-[11px] text-text-muted mt-0.5">
                      Created {new Date(c.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0 text-sm">
                  <div className="flex items-center gap-1.5 text-text-muted">
                    <Users className="w-4 h-4" />
                    <span>{c.teacherCount} teachers</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-text-muted">
                    <GraduationCap className="w-4 h-4" />
                    <span>{c.studentCount} students</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </div>
              </Card>
            </Link>
          ))}
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredColleges.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            pageSizeOptions={[20, 40, 60]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            itemLabel="colleges"
            hideOnSinglePage
          />
        </>
      )}

      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New College"
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Field id="college-name" label="College Name" required>
            <Input
              id="college-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Royal Tutorial College"
              required
            />
          </Field>
          <Field id="college-slug" label="Slug" required>
            <Input
              id="college-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="e.g. royal-tutorial"
              required
            />
          </Field>
          <Field id="college-tz" label="Timezone" required>
            <Input
              id="college-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Colombo"
              required
            />
          </Field>
          <Field id="owner-name" label="Initial Owner Full Name" required>
            <Input
              id="owner-name"
              value={ownerFullName}
              onChange={(e) => setOwnerFullName(e.target.value)}
              placeholder="e.g. Nimal Perera"
              required
            />
          </Field>
          <Field id="owner-email" label="Initial Owner Email" required>
            <Input
              id="owner-email"
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@college.lk"
              required
            />
          </Field>
          <Field
            id="owner-password"
            label="Initial Owner Password (optional)"
            hint="Leave blank to send an email setup link instead. Minimum 8 characters if set."
          >
            <div className="relative">
              <Input
                id="owner-password"
                type={showOwnerPassword ? "text" : "password"}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Set password directly (skips email)"
                minLength={8}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowOwnerPassword((v) => !v)}
                aria-label={showOwnerPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-main"
              >
                {showOwnerPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </Field>
          {plans.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field id="college-plan" label="Plan">
                <select
                  id="college-plan"
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="college-cycle" label="Billing Cycle">
                <select
                  id="college-cycle"
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
                  className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </Field>
              <Field id="college-start" label="Initial Access">
                <select
                  id="college-start"
                  value={startMode}
                  onChange={(e) => setStartMode(e.target.value as "trial" | "complimentary")}
                  className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
                >
                  <option value="trial">Free Trial</option>
                  <option value="complimentary">Complimentary</option>
                </select>
              </Field>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create College"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      {toast && (
        <Toast
          message={toast.text}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </PlatformShell>
  );
}
