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
import { ChevronRight, CheckCircle2, ExternalLink, Landmark, XCircle } from "lucide-react";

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
  billingCycle: "monthly" | "yearly";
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

type FilterKey = "all" | "expiring" | "grace" | "locked" | "trial";

function statusBadgeStyle(state: SubscriptionRow["accessState"]): {
  label: string;
  cls: string;
} {
  switch (state) {
    case "active":
      return { label: "Active", cls: "bg-[#E6F0EC] text-[#1F5C4D]" };
    case "complimentary":
      return { label: "Complimentary", cls: "bg-[#E0F2FE] text-[#0369A1]" };
    case "trial":
      return { label: "Trial", cls: "bg-[#F0EFEB] text-[#5F6670]" };
    case "grace":
      return { label: "Grace", cls: "bg-[#FBF1DE] text-[#9A5B00]" };
    case "locked":
      return { label: "Locked", cls: "bg-[#FBE9E7] text-[#A32A2A]" };
    case "suspended":
      return { label: "Suspended", cls: "bg-[#FBE9E7] text-[#A32A2A]" };
  }
}

export default function PlatformSubscriptionsPage() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingBankRequest[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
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
      setRows(data.subscriptions || []);
      setPendingRequests(data.pendingRequests || []);
      setMetrics(data.metrics || null);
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
      setToast({
        text: `Approved ${data.collegeName}! Receipt ${data.receiptNo} issued (valid through ${data.paidThrough}).`,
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

  const filtered = rows.filter((r) => {
    if (filter === "all") return true;
    if (filter === "expiring") {
      return (
        !r.isLifetime &&
        (r.accessState === "trial" || r.accessState === "active") &&
        r.daysLeft !== null &&
        r.daysLeft >= 0 &&
        r.daysLeft <= 7
      );
    }
    return r.accessState === filter;
  });

  return (
    <PlatformShell pageTitle="Subscriptions">
      <PageHeader
        title="Subscriptions"
        subtitle="Track college plans, renewals, grace periods, and manual payments."
      />

      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">Monthly Recurring (MRR)</div>
            <div className="text-xl font-bold text-[#1C1F23] tabular-nums mt-1">
              {formatLKR(metrics.mrr)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">Collected This Month</div>
            <div className="text-xl font-bold text-[#1F5C4D] tabular-nums mt-1">
              {formatLKR(metrics.collectedThisMonth)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">One-time Sales (Month)</div>
            <div className="text-xl font-bold text-[#1F5C4D] tabular-nums mt-1">
              {formatLKR(metrics.oneTimeSalesThisMonth ?? 0)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">Lifetime Colleges</div>
            <div className="text-xl font-bold text-[#1F5C4D] tabular-nums mt-1">
              {metrics.lifetimeCollegesCount ?? 0}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">Expiring in 7 Days</div>
            <div className="text-xl font-bold text-[#9A5B00] tabular-nums mt-1">
              {metrics.expiringIn7Days}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-[#5F6670]">Grace or Locked</div>
            <div className="text-xl font-bold text-[#A32A2A] tabular-nums mt-1">
              {metrics.graceOrLockedCount}
            </div>
          </Card>
        </div>
      )}

      {pendingRequests.length > 0 && (
        <Card className="p-5 mb-5 border-[#F3DCB1] bg-[#FBF1DE]/40">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#9A5B00]" />
              <h2 className="font-serif font-semibold text-base text-[#1C1F23]">
                Pending Bank Transfer Requests ({pendingRequests.length})
              </h2>
            </div>
            <span className="text-xs text-[#9A5B00] font-medium">
              Verify bank slip &amp; click Approve to activate automatically
            </span>
          </div>
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase ${
                        req.kind === "new_college"
                          ? "bg-[#E6F0EC] text-[#1F5C4D]"
                          : "bg-[#E0F2FE] text-[#0369A1]"
                      }`}
                    >
                      {req.kind === "new_college" ? "New College (/pricing)" : "Existing Owner"}
                    </span>
                    <span className="font-semibold text-sm text-[#1C1F23]">
                      {req.collegeName}
                    </span>
                    {req.planName && (
                      <span className="text-[#5F6670] capitalize">
                        &bull; {req.planName} ({req.billingCycle})
                      </span>
                    )}
                    {req.amount !== null && (
                      <span className="font-semibold text-[#1F5C4D] tabular-nums">
                        &bull; {formatLKR(req.amount)}
                      </span>
                    )}
                  </div>
                  <div className="text-[#5F6670] flex flex-wrap gap-x-3 gap-y-0.5">
                    {req.ownerName && <span>Owner: {req.ownerName}</span>}
                    {req.ownerEmail && <span>Email: {req.ownerEmail}</span>}
                    {req.phone && <span>Phone: {req.phone}</span>}
                    {req.reference && (
                      <span className="font-mono text-[#1C1F23]">Ref: {req.reference}</span>
                    )}
                    <span className="tabular-nums">Paid: {req.paidOn}</span>
                  </div>
                  {req.note && <div className="text-[#5F6670] italic">Note: {req.note}</div>}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.proofUrl && (
                    <a
                      href={req.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-medium text-[#1C1F23] hover:border-[#1F5C4D]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#1F5C4D]" />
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

      <div className="flex flex-wrap gap-1.5 mb-4">
        {(
          [
            ["all", "All"],
            ["expiring", "Expiring soon"],
            ["grace", "Grace"],
            ["locked", "Locked"],
            ["trial", "Trial"],
          ] as Array<[FilterKey, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={filter === key ? "primary" : "secondary"}
            onClick={() => setFilter(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-20 w-full rounded-[6px]" />
          <Skeleton className="h-20 w-full rounded-[6px]" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#5F6670]">
          No colleges match this filter.
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs text-[#5F6670] text-left">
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
              <tbody className="divide-y divide-[#E4E1DA]">
                {filtered
                  .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map((r) => {
                  const badge = statusBadgeStyle(r.accessState);
                  const dateVal = r.paidThrough || r.trialEndsOn || "-";
                  return (
                    <tr key={r.collegeId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3 px-4 font-medium text-[#1C1F23]">
                        <div>{r.collegeName}</div>
                        <div className="text-xs font-mono text-[#5F6670]">/{r.slug}</div>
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
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#E6F0EC] text-[#1F5C4D]">
                              Lifetime
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {r.isLifetime ? "Lifetime" : dateVal}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {r.isLifetime ? "—" : r.daysLeft !== null ? `${r.daysLeft}d` : "—"}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {r.accessState === "complimentary" ? "Free" : formatLKR(r.price)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/platform/colleges/${r.collegeId}`}
                          className="inline-flex items-center text-xs font-medium text-[#1F5C4D] hover:underline"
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
                  <Card className="p-4 flex flex-col gap-2 hover:border-[#1F5C4D] transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#1C1F23] truncate">
                          {r.collegeName}
                        </div>
                        <div className="text-xs text-[#5F6670]">
                          {r.planName} &bull;{" "}
                          {r.billingCycle === "one_time" ? "One-time" : r.billingCycle}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {r.isLifetime && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#E6F0EC] text-[#1F5C4D]">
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
                    <div className="flex items-center justify-between text-xs text-[#5F6670] pt-1 border-t border-[#E4E1DA]">
                      <span className="tabular-nums">
                        {r.isLifetime
                          ? "Lifetime access"
                          : `Through: ${dateVal}${r.daysLeft !== null ? ` (${r.daysLeft}d)` : ""}`}
                      </span>
                      <span className="font-semibold text-[#1C1F23] tabular-nums">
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
