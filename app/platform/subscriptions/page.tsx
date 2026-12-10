"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { Pagination } from "@/components/ui/Pagination";
import { formatLKR } from "@/lib/money";
import {
  ChevronRight,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Landmark,
  Search,
  XCircle,
} from "lucide-react";
import { Input } from "@/components/ui/Input";
import { buildCollegePublicUrl } from "@/lib/tenant-domain";

interface SubscriptionRow {
  collegeId: string;
  collegeName: string;
  slug: string;
  planName: string;
  billingCycle: "monthly" | "yearly" | "one_time";
  price: number;
  accessState: "trial" | "active" | "grace" | "locked" | "suspended" | "complimentary";
  isLifetime?: boolean;
  effectiveEndDate: string | null;
  paidThrough: string | null;
  trialEndsOn: string | null;
  daysLeft: number | null;
}

interface PendingBankRequest {
  id: string;
  kind: "new_college" | "existing_owner";
  collegeId: string | null;
  collegeName: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  planId: string | null;
  planName: string;
  billingCycle: "monthly" | "yearly" | "one_time";
  amount: number | null;
  paidOn: string;
  reference: string;
  note: string;
  proofName: string | null;
  proofUrl: string | null;
  submittedAt: string;
}

interface Metrics {
  mrr: number;
  collectedThisMonth: number;
  oneTimeSalesThisMonth: number;
  lifetimeCollegesCount: number;
  expiringIn7Days: number;
  graceOrLockedCount: number;
}

type FilterKey =
  | "all"
  | "active"
  | "trial"
  | "expiring"
  | "grace"
  | "locked"
  | "lifetime"
  | "complimentary"
  | "suspended";

function statusBadgeStyle(state: SubscriptionRow["accessState"]): {
  label: string;
  cls: string;
} {
  switch (state) {
    case "active":
      return { label: "Active", cls: "bg-primary-soft text-primary" };
    case "complimentary":
      return { label: "Complimentary", cls: "bg-primary-soft text-primary" };
    case "trial":
      return { label: "Trial", cls: "bg-background text-text-muted" };
    case "grace":
      return { label: "Grace", cls: "bg-warning-bg text-warning-text" };
    case "locked":
      return { label: "Locked", cls: "bg-danger-bg text-danger-text" };
    case "suspended":
      return { label: "Suspended", cls: "bg-danger-bg text-danger-text" };
  }
}

export default function PlatformSubscriptionsPage() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingBankRequest[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showGuide, setShowGuide] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/platform/subscriptions");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load subscriptions.");
      const nextPending = data.pendingRequests || [];
      setRows(data.subscriptions || []);
      setPendingRequests(nextPending);
      setMetrics(data.metrics || null);
      window.dispatchEvent(
        new CustomEvent("tcm:platform-counts", {
          detail: { pendingBankCount: nextPending.length },
        })
      );
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load subscriptions.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleApproveRequest(req: PendingBankRequest) {
    setProcessingId(req.id);
    try {
      const res = await fetch(`/api/platform/subscription-requests/${req.id}/approve`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to approve request.");
      const expiryText = data.isLifetime
        ? "Lifetime access activated"
        : data.paidThrough
        ? `valid through ${data.paidThrough}`
        : "activated";
      setToast({
        text: `Approved ${data.collegeName}! Receipt ${data.receiptNo} issued (${expiryText}).`,
        variant: "success",
      });
      await load();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to approve request.", variant: "danger" });
    } finally {
      setProcessingId(null);
    }
  }

  async function handleDismissRequest(req: PendingBankRequest) {
    setProcessingId(req.id);
    try {
      const res = await fetch(`/api/platform/subscription-requests/${req.id}/dismiss`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to dismiss request.");
      setToast({ text: "Request dismissed.", variant: "success" });
      await load();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to dismiss request.", variant: "danger" });
    } finally {
      setProcessingId(null);
    }
  }

  useEffect(() => {
    load();
  }, [load]);

  const matchesFilter = (r: SubscriptionRow, key: FilterKey): boolean => {
    if (key === "all") return true;
    if (key === "lifetime") return Boolean(r.isLifetime);
    if (key === "expiring") {
      return (
        !r.isLifetime &&
        (r.accessState === "trial" || r.accessState === "active") &&
        r.daysLeft !== null &&
        r.daysLeft >= 0 &&
        r.daysLeft <= 7
      );
    }
    return r.accessState === key;
  };

  const filtered = rows.filter((r) => {
    if (!matchesFilter(r, filter)) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return r.collegeName.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q);
  });

  return (
    <PlatformShell pageTitle="Subscriptions">
      <PageHeader
        title="Subscriptions"
        subtitle="Track college plans, bank-transfer approvals, renewals, grace periods, and lifetime accounts."
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowGuide((v) => !v)}
          >
            <HelpCircle className="w-4 h-4 mr-1.5" />
            {showGuide ? "Hide Guide" : "How Subscriptions Work"}
          </Button>
        }
      />

      {showGuide && (
        <Card className="p-4 mb-4 bg-background border-primary/25 space-y-2 text-xs text-text-muted">
          <div className="font-semibold text-sm text-text-main">
            Super Admin Subscription Lifecycle Guide
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-[6px] bg-surface border border-border space-y-1">
              <div className="font-semibold text-text-main">1. Access States</div>
              <p>
                <strong>Trial (14d)</strong> &rarr; <strong>Active</strong> (paid through date) &rarr;{" "}
                <strong>Grace (+7d)</strong> (owner sees warning) &rarr; <strong>Locked</strong>{" "}
                (blocked except Subscription page).
              </p>
            </div>
            <div className="p-3 rounded-[6px] bg-surface border border-border space-y-1">
              <div className="font-semibold text-text-main">2. Special States</div>
              <p>
                <strong>Lifetime</strong> &amp; <strong>Complimentary</strong> never expire and skip
                reminders. <strong>Suspended</strong> always blocks access regardless of payment.
              </p>
            </div>
            <div className="p-3 rounded-[6px] bg-surface border border-border space-y-1">
              <div className="font-semibold text-text-main">3. Recording &amp; Approvals</div>
              <p>
                Verify bank slip &amp; click <strong>Approve</strong> on pending requests, or open{" "}
                <strong>Manage</strong> on any college to record payments, adjust dates, or reverse.
              </p>
            </div>
          </div>
        </Card>
      )}

      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
          <Card className="p-4">
            <div className="text-xs text-text-muted">Monthly Recurring (MRR)</div>
            <div className="text-xl font-bold text-text-main tabular-nums mt-1">
              {formatLKR(metrics.mrr)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Collected This Month</div>
            <div className="text-xl font-bold text-primary tabular-nums mt-1">
              {formatLKR(metrics.collectedThisMonth)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">One-time Sales (Month)</div>
            <div className="text-xl font-bold text-primary tabular-nums mt-1">
              {formatLKR(metrics.oneTimeSalesThisMonth ?? 0)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Lifetime Colleges</div>
            <div className="text-xl font-bold text-primary tabular-nums mt-1">
              {metrics.lifetimeCollegesCount ?? 0}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Expiring in 7 Days</div>
            <div className="text-xl font-bold text-warning-text tabular-nums mt-1">
              {metrics.expiringIn7Days}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-text-muted">Grace or Locked</div>
            <div className="text-xl font-bold text-danger-text tabular-nums mt-1">
              {metrics.graceOrLockedCount}
            </div>
          </Card>
        </div>
      )}

      {pendingRequests.length > 0 && (
        <Card className="p-5 mb-5 border-warning-border bg-warning-bg/40">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-warning-text" />
              <h2 className="font-serif font-semibold text-base text-text-main">
                Pending Bank Transfer Requests ({pendingRequests.length})
              </h2>
            </div>
            <span className="text-xs text-warning-text font-medium">
              Verify bank slip &amp; click Approve to activate automatically
            </span>
          </div>
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-[6px] border border-border bg-surface flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase ${
                        req.kind === "new_college"
                          ? "bg-primary-soft text-primary"
                          : "bg-primary-soft text-primary"
                      }`}
                    >
                      {req.kind === "new_college" ? "New College (/pricing)" : "Existing Owner"}
                    </span>
                    <span className="font-semibold text-sm text-text-main">
                      {req.collegeName}
                    </span>
                    {req.planName && (
                      <span className="text-text-muted capitalize">
                        &bull; {req.planName} ({req.billingCycle})
                      </span>
                    )}
                    {req.amount !== null && (
                      <span className="font-semibold text-primary tabular-nums">
                        &bull; {formatLKR(req.amount)}
                      </span>
                    )}
                  </div>
                  <div className="text-text-muted flex flex-wrap gap-x-3 gap-y-0.5">
                    {req.ownerName && <span>Owner: {req.ownerName}</span>}
                    {req.ownerEmail && <span>Email: {req.ownerEmail}</span>}
                    {req.phone && <span>Phone: {req.phone}</span>}
                    {req.reference && (
                      <span className="font-mono text-text-main">Ref: {req.reference}</span>
                    )}
                    <span className="tabular-nums">Paid: {req.paidOn}</span>
                  </div>
                  {req.note && <div className="text-text-muted italic">Note: {req.note}</div>}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.proofUrl && (
                    <a
                      href={req.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-primary" />
                      View Proof{req.proofName ? ` (${req.proofName.slice(0, 18)})` : ""}
                    </a>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={processingId === req.id}
                    onClick={() => handleApproveRequest(req)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    {processingId === req.id
                      ? "Processing..."
                      : req.kind === "new_college"
                      ? "Approve & Activate College"
                      : "Approve & Extend Plan"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="quiet"
                    disabled={processingId === req.id}
                    onClick={() => handleDismissRequest(req)}
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" />
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["trial", "Trial"],
              ["expiring", "Expiring ≤7d"],
              ["grace", "Grace"],
              ["locked", "Locked"],
              ["lifetime", "Lifetime"],
              ["complimentary", "Complimentary"],
              ["suspended", "Suspended"],
            ] as Array<[FilterKey, string]>
          ).map(([key, label]) => {
            const count = rows.filter((r) => matchesFilter(r, key)).length;
            return (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={filter === key ? "primary" : "secondary"}
                onClick={() => {
                  setFilter(key);
                  setCurrentPage(1);
                }}
              >
                {label} ({count})
              </Button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search college or slug..."
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-20 w-full rounded-[6px]" />
          <Skeleton className="h-20 w-full rounded-[6px]" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-text-muted">
          No colleges match this filter.
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-background border-b border-border text-xs text-text-muted text-left">
                <tr>
                  <th className="py-3 px-4 font-medium">College</th>
                  <th className="py-3 px-4 font-medium">Plan</th>
                  <th className="py-3 px-4 font-medium">Cycle</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Paid / Trial Through</th>
                  <th className="py-3 px-4 font-medium text-right">Days Left</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered
                  .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map((r) => {
                  const badge = statusBadgeStyle(r.accessState);
                  const dateVal = r.paidThrough || r.trialEndsOn || "-";
                  return (
                    <tr key={r.collegeId} className="hover:bg-background transition-colors">
                      <td className="py-3 px-4 font-medium text-text-main">
                        <div>{r.collegeName}</div>
                        <div className="text-xs font-mono text-text-muted">
                          {buildCollegePublicUrl(r.slug).replace(/^https?:\/\//, "")}
                        </div>
                      </td>
                      <td className="py-3 px-4">{r.planName}</td>
                      <td className="py-3 px-4 capitalize">
                        {r.billingCycle === "one_time" ? "One-time" : r.billingCycle}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          {r.isLifetime && (
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-primary-soft text-primary">
                              Lifetime
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {r.isLifetime ? "Lifetime" : dateVal}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {r.isLifetime ? (
                          "—"
                        ) : r.daysLeft === null ? (
                          "—"
                        ) : r.daysLeft < 0 ? (
                          <span className="text-danger-text font-medium">
                            {Math.abs(r.daysLeft)}d overdue
                          </span>
                        ) : (
                          `${r.daysLeft}d`
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {r.accessState === "complimentary" ? "Free" : formatLKR(r.price)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/platform/colleges/${r.collegeId}`}
                          className="inline-flex items-center text-xs font-medium text-primary hover:underline"
                        >
                          Manage
                          <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Mobile Cards (375px safe) */}
          <div className="grid gap-3 md:hidden">
            {filtered
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map((r) => {
              const badge = statusBadgeStyle(r.accessState);
              const dateVal = r.paidThrough || r.trialEndsOn || "-";
              return (
                <Link key={r.collegeId} href={`/platform/colleges/${r.collegeId}`}>
                  <Card className="p-4 flex flex-col gap-2 hover:border-primary transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-text-main truncate">
                          {r.collegeName}
                        </div>
                        <div className="text-xs text-text-muted">
                          {r.planName} &bull;{" "}
                          {r.billingCycle === "one_time" ? "One-time" : r.billingCycle}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {r.isLifetime && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-primary-soft text-primary">
                            Lifetime
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-text-muted pt-1 border-t border-border">
                      <span className="tabular-nums">
                        {r.isLifetime
                          ? "Lifetime access"
                          : `Through: ${dateVal}${
                              r.daysLeft !== null
                                ? r.daysLeft < 0
                                  ? ` (${Math.abs(r.daysLeft)}d overdue)`
                                  : ` (${r.daysLeft}d)`
                                : ""
                            }`}
                      </span>
                      <span className="font-semibold text-text-main tabular-nums">
                        {r.accessState === "complimentary" ? "Free" : formatLKR(r.price)}
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            pageSizeOptions={[20, 40, 60]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            itemLabel="subscriptions"
            hideOnSinglePage
          />
        </>
      )}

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
