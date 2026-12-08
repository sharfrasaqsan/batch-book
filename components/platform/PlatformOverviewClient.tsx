"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatLKR } from "@/lib/money";
import {
  Building2,
  CreditCard,
  Clock,
  AlertTriangle,
  MessageSquare,
  Mail,
  ArrowRight,
  CheckCircle2,
  Activity,
  Sparkles,
} from "lucide-react";

interface OverviewCollege {
  id: string;
  name: string;
  slug: string;
  status: "active" | "suspended";
  teacherCount: number;
  studentCount: number;
  created_at: string;
}

interface OverviewSubMetrics {
  mrr: number;
  collectedThisMonth: number;
  oneTimeSalesThisMonth: number;
  lifetimeCollegesCount: number;
  expiringIn7Days: number;
  graceOrLockedCount: number;
}

interface OverviewSubscriptionRow {
  collegeId: string;
  collegeName: string;
  planName: string | null;
  accessState: string;
  isLifetime: boolean;
  billingCycle: string;
  effectiveEndDate: string | null;
  daysLeft: number | null;
}

interface OverviewPendingRequest {
  id: string;
  kind: "new_college" | "existing_owner";
  collegeName: string;
  ownerName: string;
  planName: string;
  billingCycle: string;
  amount: number;
  createdAt: string;
}

interface OverviewMessage {
  id: string;
  kind: "demo" | "contact";
  stage: "new" | "in_progress" | "resolved" | "won" | "lost";
  name: string;
  collegeName: string;
  subject: string;
  createdAt: string;
}

interface OverviewActivityItem {
  id: string;
  collegeName: string;
  whoLabel: string;
  action: string;
  at: string;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-LK", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatActionLabel(action: string): string {
  return action
    .replace(/^platform_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function PlatformOverviewClient({ adminEmail }: { adminEmail: string }) {
  const [loading, setLoading] = useState(true);
  const [colleges, setColleges] = useState<OverviewCollege[]>([]);
  const [metrics, setMetrics] = useState<OverviewSubMetrics>({
    mrr: 0,
    collectedThisMonth: 0,
    oneTimeSalesThisMonth: 0,
    lifetimeCollegesCount: 0,
    expiringIn7Days: 0,
    graceOrLockedCount: 0,
  });
  const [subscriptions, setSubscriptions] = useState<OverviewSubscriptionRow[]>([]);
  const [pendingRequests, setPendingRequests] = useState<OverviewPendingRequest[]>([]);
  const [openMessages, setOpenMessages] = useState<OverviewMessage[]>([]);
  const [openDemoCount, setOpenDemoCount] = useState(0);
  const [openContactCount, setOpenContactCount] = useState(0);
  const [activity, setActivity] = useState<OverviewActivityItem[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [colRes, subRes, msgRes, actRes] = await Promise.all([
        fetch("/api/platform/colleges"),
        fetch("/api/platform/subscriptions"),
        fetch("/api/platform/messages"),
        fetch("/api/platform/activity"),
      ]);

      if (colRes.ok) {
        const d = await colRes.json();
        setColleges(Array.isArray(d.colleges) ? d.colleges : []);
      }
      if (subRes.ok) {
        const d = await subRes.json();
        if (d.metrics) setMetrics(d.metrics);
        setSubscriptions(Array.isArray(d.subscriptions) ? d.subscriptions : []);
        setPendingRequests(Array.isArray(d.pendingRequests) ? d.pendingRequests : []);
      }
      if (msgRes.ok) {
        const d = await msgRes.json();
        const msgs = Array.isArray(d.messages) ? (d.messages as OverviewMessage[]) : [];
        setOpenMessages(msgs.filter((m) => m.stage === "new" || m.stage === "in_progress"));
        setOpenDemoCount(typeof d.openDemoCount === "number" ? d.openDemoCount : 0);
        setOpenContactCount(typeof d.openContactCount === "number" ? d.openContactCount : 0);
      }
      if (actRes.ok) {
        const d = await actRes.json();
        setActivity(Array.isArray(d.activity) ? d.activity.slice(0, 6) : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeColleges = colleges.filter((c) => c.status === "active").length;
  const suspendedColleges = colleges.filter((c) => c.status === "suspended").length;
  const totalStudents = colleges.reduce((sum, c) => sum + (c.studentCount || 0), 0);
  const totalTeachers = colleges.reduce((sum, c) => sum + (c.teacherCount || 0), 0);

  const expiringSoonList = subscriptions
    .filter(
      (s) =>
        !s.isLifetime &&
        typeof s.daysLeft === "number" &&
        s.daysLeft >= 0 &&
        s.daysLeft <= 7 &&
        s.accessState !== "complimentary" &&
        s.accessState !== "suspended"
    )
    .slice(0, 5);

  const trialCount = subscriptions.filter((s) => s.accessState === "trial").length;
  const activeSubCount = subscriptions.filter(
    (s) => s.accessState === "active" || s.accessState === "complimentary"
  ).length;

  const hasAttentionItems =
    pendingRequests.length > 0 ||
    metrics.expiringIn7Days > 0 ||
    openDemoCount > 0 ||
    openContactCount > 0;

  return (
    <PlatformShell pageTitle="Platform Overview" adminEmail={adminEmail}>
      <div className="space-y-6">
        <PageHeader
          title="Platform Overview"
          subtitle="Live summary of tutorial colleges, subscriptions, approvals, and incoming inquiries."
          action={
            <Link
              href="/platform/colleges"
              className="min-h-[40px] px-4 py-2 inline-flex items-center gap-2 rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              <Building2 className="w-4 h-4" />
              <span>Manage Colleges</span>
            </Link>
          }
        />

        {/* Attention Required Strip */}
        {!loading && hasAttentionItems && (
          <Card className="p-4 border-warning-border bg-warning-bg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-warning-text">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Action needed across the platform</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {pendingRequests.length > 0 && (
                  <Link
                    href="/platform/subscriptions"
                    className="px-2.5 py-1 rounded-full bg-surface border border-warning-border text-warning-text font-medium hover:bg-warning-bg transition-colors"
                  >
                    {pendingRequests.length} Pending Bank Request{pendingRequests.length === 1 ? "" : "s"}
                  </Link>
                )}
                {metrics.expiringIn7Days > 0 && (
                  <Link
                    href="/platform/subscriptions"
                    className="px-2.5 py-1 rounded-full bg-surface border border-warning-border text-warning-text font-medium hover:bg-warning-bg transition-colors"
                  >
                    {metrics.expiringIn7Days} Expiring in 7d
                  </Link>
                )}
                {openDemoCount > 0 && (
                  <Link
                    href="/platform/demos"
                    className="px-2.5 py-1 rounded-full bg-surface border border-warning-border text-warning-text font-medium hover:bg-warning-bg transition-colors"
                  >
                    {openDemoCount} Open Demo{openDemoCount === 1 ? "" : "s"}
                  </Link>
                )}
                {openContactCount > 0 && (
                  <Link
                    href="/platform/messages"
                    className="px-2.5 py-1 rounded-full bg-surface border border-warning-border text-warning-text font-medium hover:bg-warning-bg transition-colors"
                  >
                    {openContactCount} Open Message{openContactCount === 1 ? "" : "s"}
                  </Link>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="p-4 space-y-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-3 w-36" />
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/platform/colleges" className="block group">
              <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                  <span>Colleges</span>
                  <Building2 className="w-4 h-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-text-main tabular-nums">
                  {activeColleges}
                  <span className="text-sm font-normal text-text-muted ml-1.5">
                    / {colleges.length} total
                  </span>
                </div>
                <div className="mt-1.5 text-xs text-text-muted tabular-nums">
                  {totalStudents.toLocaleString()} students · {totalTeachers.toLocaleString()} teachers
                  {suspendedColleges > 0 ? ` · ${suspendedColleges} suspended` : ""}
                </div>
              </Card>
            </Link>

            <Link href="/platform/subscriptions" className="block group">
              <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                  <span>Monthly Recurring (MRR)</span>
                  <CreditCard className="w-4 h-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-primary tabular-nums">
                  {formatLKR(metrics.mrr)}
                </div>
                <div className="mt-1.5 text-xs text-text-muted tabular-nums">
                  {activeSubCount} active · {trialCount} in trial
                </div>
              </Card>
            </Link>

            <Link href="/platform/subscriptions" className="block group">
              <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                  <span>One-Time &amp; Collected (Mo)</span>
                  <Sparkles className="w-4 h-4 text-accent" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-text-main tabular-nums">
                  {formatLKR(metrics.collectedThisMonth)}
                </div>
                <div className="mt-1.5 text-xs text-text-muted tabular-nums">
                  One-time: {formatLKR(metrics.oneTimeSalesThisMonth)} · {metrics.lifetimeCollegesCount} lifetime
                </div>
              </Card>
            </Link>

            <Link href="/platform/subscriptions" className="block group">
              <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                  <span>Renewals &amp; Risk</span>
                  <Clock className="w-4 h-4 text-text-muted" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-text-main tabular-nums">
                  {metrics.expiringIn7Days}
                  <span className="text-sm font-normal text-text-muted ml-1.5">expiring in 7d</span>
                </div>
                <div className="mt-1.5 text-xs text-text-muted tabular-nums">
                  {metrics.graceOrLockedCount} in grace or locked · {pendingRequests.length} pending requests
                </div>
              </Card>
            </Link>
          </div>
        )}

        {/* Two-Column Operational Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pending Approvals & Expiring Soon */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="font-serif text-base font-semibold text-text-main">
                  Pending Subscription Approvals
                </h2>
                <p className="text-xs text-text-muted">
                  Bank transfers and one-time requests awaiting verification
                </p>
              </div>
              <Link
                href="/platform/subscriptions"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="py-5 text-center text-xs text-text-muted flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <span>All bank transfer requests have been reviewed.</span>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {pendingRequests.slice(0, 5).map((req) => (
                  <div key={req.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text-main truncate">
                        {req.collegeName}
                      </div>
                      <div className="text-xs text-text-muted truncate">
                        {req.planName || "Plan"} · {req.billingCycle.replace("_", "-")} ·{" "}
                        {formatShortDate(req.createdAt)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-primary tabular-nums">
                        {formatLKR(req.amount)}
                      </div>
                      <div className="text-[11px] text-text-muted">
                        {req.kind === "new_college" ? "New college" : "Renewal"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {expiringSoonList.length > 0 && (
              <div className="pt-3 border-t border-border space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Expiring Within 7 Days
                </div>
                <div className="space-y-1.5">
                  {expiringSoonList.map((sub) => (
                    <Link
                      key={sub.collegeId}
                      href={`/platform/colleges/${sub.collegeId}`}
                      className="flex items-center justify-between text-xs py-1 hover:text-primary"
                    >
                      <span className="font-medium text-text-main truncate">{sub.collegeName}</span>
                      <span className="tabular-nums text-warning-text shrink-0">
                        {sub.daysLeft === 0 ? "Today" : `${sub.daysLeft}d left`} ({sub.effectiveEndDate})
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Open Demos & Contact Inquiries */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="font-serif text-base font-semibold text-text-main">
                  Open Demos &amp; Inquiries
                </h2>
                <p className="text-xs text-text-muted">
                  {openDemoCount} demo{openDemoCount === 1 ? "" : "s"} · {openContactCount} contact
                  message{openContactCount === 1 ? "" : "s"} in pipeline
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <Link href="/platform/demos" className="text-primary hover:underline">
                  Demos
                </Link>
                <Link href="/platform/messages" className="text-primary hover:underline">
                  Messages
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : openMessages.length === 0 ? (
              <div className="py-5 text-center text-xs text-text-muted flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <span>Inbox clear — no open demos or contact messages.</span>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {openMessages.slice(0, 5).map((msg) => (
                  <Link
                    key={msg.id}
                    href={msg.kind === "demo" ? "/platform/demos" : "/platform/messages"}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-background -mx-2 px-2 rounded transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded bg-primary-soft text-primary flex items-center justify-center shrink-0">
                        {msg.kind === "demo" ? (
                          <MessageSquare className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-text-main truncate">
                          {msg.collegeName || msg.name || msg.subject}
                        </div>
                        <div className="text-xs text-text-muted truncate">
                          {msg.kind === "demo" ? "Demo request" : msg.subject} ·{" "}
                          {formatShortDate(msg.createdAt)}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-background border border-border text-text-muted shrink-0 capitalize">
                      {msg.stage.replace("_", " ")}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Recent Platform Activity */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <h2 className="font-serif text-base font-semibold text-text-main">
                Recent Platform Activity
              </h2>
            </div>
            <Link
              href="/platform/activity"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Full Audit Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : activity.length === 0 ? (
            <p className="text-xs text-text-muted py-3">No recent platform activity recorded.</p>
          ) : (
            <div className="divide-y divide-border">
              {activity.map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-text-main">
                      {formatActionLabel(item.action)}
                    </span>
                    <span className="text-text-muted truncate">
                      · {item.collegeName} · {item.whoLabel}
                    </span>
                  </div>
                  <span className="text-text-muted tabular-nums shrink-0">
                    {formatShortDate(item.at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PlatformShell>
  );
}
