"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { formatLKR } from "@/lib/money";
import { ArrowLeft, Download, CreditCard, CheckCircle2, Building2, Landmark, FileUp, Check, Copy, Lock } from "lucide-react";

interface OwnerSubscription {
  id: string;
  planId?: string;
  planName: string;
  maxStudents: number | null;
  billingCycle: "monthly" | "yearly" | "one_time";
  price: number;
  status: string;
  isComplimentary: boolean;
  isLifetime?: boolean;
  trialEndsOn: string | null;
  paidThrough: string | null;
  accessState: "trial" | "active" | "grace" | "locked" | "suspended" | "complimentary";
  effectiveEndDate: string | null;
  daysLeft: number | null;
  graceDays: number;
  features?: {
    monthlyReports: boolean;
    webPushNotifications: boolean;
    customBranding: boolean;
    multiCollege: boolean;
    publicSite?: boolean;
  };
}

interface OwnerPayment {
  id: string;
  amount: number;
  method: string;
  reference: string;
  paidOn: string;
  periodsCovered: number;
  periodFrom: string | null;
  periodTo: string | null;
  receiptNo: string;
  isReversal: boolean;
  note: string;
}

interface AvailablePlan {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  oneTimePrice: number | null;
  oneTimeTermMonths: number | null;
  maxStudents: number | null;
}

function statusChip(state: OwnerSubscription["accessState"]) {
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

export default function OwnerSubscriptionPage() {
  const [sub, setSub] = useState<OwnerSubscription | null>(null);
  const [capacity, setCapacity] = useState<{
    currentCount: number;
    maxStudents: number | null;
    nearLimit: boolean;
  } | null>(null);
  const [platform, setPlatform] = useState<{
    businessName: string;
    address: string;
    phone: string;
    email: string;
    bankDetails: string;
  } | null>(null);
  const [payments, setPayments] = useState<OwnerPayment[]>([]);
  const [plans, setPlans] = useState<AvailablePlan[]>([]);
  const [planCycle, setPlanCycle] = useState<"monthly" | "yearly" | "one_time">("monthly");
  const [activeTab, setActiveTab] = useState<"subscription" | "billing">("subscription");
  const [loading, setLoading] = useState(true);

  const [paidSheetOpen, setPaidSheetOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [selectedCycle, setSelectedCycle] = useState<"monthly" | "yearly" | "one_time">("monthly");
  const [transferAmount, setTransferAmount] = useState("");
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [copiedBank, setCopiedBank] = useState(false);
  const [sendingNotice, setSendingNotice] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/owner/subscription");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load subscription.");
      setSub(data.subscription);
      setCapacity(data.capacity || null);
      setPlatform(data.platform || null);
      setPlans(data.plans || []);
      setPayments(data.payments || []);
      if (data.subscription) {
        setPlanCycle(data.subscription.billingCycle || "monthly");
        setSelectedCycle(data.subscription.billingCycle || "monthly");
        setSelectedPlanId(data.subscription.planId || "");
        setTransferAmount(String(data.subscription.price || ""));
      }
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load subscription.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openPaidSheetForPlan(
    plan?: AvailablePlan,
    cycleOverride?: "monthly" | "yearly" | "one_time"
  ) {
    const nextCycle = cycleOverride || planCycle;
    setSelectedCycle(nextCycle);
    if (plan) {
      setSelectedPlanId(plan.id);
      const amt =
        nextCycle === "one_time"
          ? plan.oneTimePrice ?? plan.monthlyPrice
          : nextCycle === "yearly"
          ? plan.yearlyPrice
          : plan.monthlyPrice;
      setTransferAmount(String(amt));
    } else if (sub) {
      setSelectedPlanId(sub.planId || "");
      setTransferAmount(String(sub.price || ""));
    }
    setPaidSheetOpen(true);
    setProofFile(null);
  }

  async function handleIHavePaid(e: React.FormEvent) {
    e.preventDefault();
    if (proofFile && proofFile.size > 5 * 1024 * 1024) {
      setToast({ text: "Proof file must be 5 MB or smaller.", variant: "danger" });
      return;
    }
    setSendingNotice(true);
    const chosenPlan = plans.find((p) => p.id === selectedPlanId);
    try {
      const formData = new FormData();
      if (selectedPlanId) formData.append("planId", selectedPlanId);
      if (chosenPlan?.name || sub?.planName) {
        formData.append("planName", chosenPlan?.name || sub?.planName || "");
      }
      formData.append("billingCycle", selectedCycle);
      if (transferAmount) formData.append("amount", transferAmount);
      if (paidOn) formData.append("paidOn", paidOn);
      formData.append("reference", reference);
      formData.append("note", note);
      if (proofFile) formData.append("proof", proofFile);

      const res = await fetch("/api/owner/subscription/i-have-paid", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to notify platform admin.");
      setToast({ text: data.message, variant: "success" });
      setPaidSheetOpen(false);
      setReference("");
      setNote("");
      setProofFile(null);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to notify platform admin.", variant: "danger" });
    } finally {
      setSendingNotice(false);
    }
  }

  const chip = sub ? statusChip(sub.accessState) : null;

  return (
    <OwnerShell pageTitle="Subscription">
      <div className="mb-2">
        <Link
          href="/owner/more"
          className="inline-flex items-center text-xs font-medium text-primary hover:underline min-h-[36px]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
          Back to More
        </Link>
      </div>

      <PageHeader
        title="Subscription & Billing"
        subtitle="Your college plan, renewal schedule, bank transfer details, and receipts"
        action={
          <Button type="button" onClick={() => openPaidSheetForPlan()}>
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            I Have Paid
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full rounded-[6px]" />
          <Skeleton className="h-44 w-full rounded-[6px]" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Tab Bar */}
          <div
            role="tablist"
            aria-label="Subscription and billing sections"
            className="flex items-center gap-1 border-b border-border overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "subscription"}
              onClick={() => setActiveTab("subscription")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "subscription"
                  ? "border-primary text-primary bg-primary-soft/30"
                  : "border-transparent text-text-muted hover:text-text-main hover:bg-surface"
              }`}
            >
              <CreditCard className="w-4 h-4" />
              Subscription
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "billing"}
              onClick={() => setActiveTab("billing")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "billing"
                  ? "border-primary text-primary bg-primary-soft/30"
                  : "border-transparent text-text-muted hover:text-text-main hover:bg-surface"
              }`}
            >
              <Landmark className="w-4 h-4" />
              Billing &amp; Payments
              {payments.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-background border border-border text-text-muted tabular-nums">
                  {payments.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === "subscription" && (
            <div role="tabpanel" className="space-y-5">
              {/* Current Plan Summary */}
          <Card className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-serif font-semibold text-lg text-text-main">
                    {sub ? `${sub.planName} Plan` : "No Subscription Assigned"}
                  </h2>
                  {chip && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${chip.cls}`}
                    >
                      {chip.label}
                    </span>
                  )}
                </div>
                {sub && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 text-xs">
                      <div>
                        <div className="text-text-muted">Billing Cycle</div>
                        <div className="font-semibold text-text-main capitalize mt-0.5">
                          {sub.billingCycle === "one_time" ? "One-time" : sub.billingCycle}
                        </div>
                      </div>
                      <div>
                        <div className="text-text-muted">Price</div>
                        <div className="font-semibold text-text-main tabular-nums mt-0.5">
                          {sub.isComplimentary ? "Complimentary" : formatLKR(sub.price)}
                        </div>
                      </div>
                      <div>
                        <div className="text-text-muted">
                          {sub.isLifetime
                            ? "Access"
                            : sub.paidThrough
                            ? "Valid Until"
                            : "Trial Ends"}
                        </div>
                        <div className="font-semibold text-text-main tabular-nums mt-0.5">
                          {sub.isComplimentary
                            ? "Never expires"
                            : sub.isLifetime
                            ? "Lifetime access"
                            : sub.paidThrough || sub.trialEndsOn || "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-text-muted">
                          {sub.isLifetime ? "Paid On" : "Days Left"}
                        </div>
                        <div className="font-semibold text-text-main tabular-nums mt-0.5">
                          {sub.isComplimentary
                            ? "Unlimited"
                            : sub.isLifetime
                            ? payments.find((pm) => !pm.isReversal)?.paidOn || "—"
                            : sub.daysLeft !== null
                            ? `${sub.daysLeft} day${Math.abs(sub.daysLeft) === 1 ? "" : "s"}`
                            : "—"}
                        </div>
                      </div>
                    </div>
                    {!sub.isComplimentary && !sub.isLifetime && (
                      <div className="mt-4 pt-3 border-t border-border text-xs text-text-muted space-y-1">
                        <div>
                          <span className="font-semibold text-text-main">How renewal works:</span>{" "}
                          You receive automatic reminders 7, 3, and 1 day before{" "}
                          <span className="font-medium text-text-main tabular-nums">
                            {sub.paidThrough || sub.trialEndsOn || "your expiry date"}
                          </span>
                          . Transfer your plan amount and click{" "}
                          <span className="font-medium text-text-main">I Have Paid</span> with your bank slip.
                        </div>
                        <div>
                          <span className="font-semibold text-text-main">
                            Grace period ({sub.graceDays} days):
                          </span>{" "}
                          If your plan expires, you still get {sub.graceDays} extra days of full access
                          {sub.effectiveEndDate ? ` (until ${sub.effectiveEndDate})` : ""}. After that,
                          operational pages lock until payment is verified—your college data is never deleted.
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              {capacity && (
                <div className="px-3 py-2 rounded-[6px] bg-background border border-border text-xs shrink-0">
                  <div className="text-text-muted">Student Capacity</div>
                  <div className="font-semibold text-text-main tabular-nums mt-0.5">
                    {capacity.currentCount} /{" "}
                    {capacity.maxStudents !== null ? capacity.maxStudents : "Unlimited"}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Plan Features & Entitlements */}
          {sub?.features && (
            <Card className="p-5">
              <h3 className="font-serif font-semibold text-base text-text-main mb-3">
                What&apos;s Included in {sub.planName}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  {
                    label:
                      sub.maxStudents !== null
                        ? `Up to ${sub.maxStudents} active students`
                        : "Unlimited active students",
                    enabled: true,
                    tier: "Core",
                  },
                  {
                    label: "Monthly financial & salary PDF reports",
                    enabled: sub.features.monthlyReports,
                    tier: "Growth+",
                  },
                  {
                    label: "Web Push notifications",
                    enabled: sub.features.webPushNotifications,
                    tier: "Growth+",
                  },
                  {
                    label: "Custom college logo & letterhead on PDFs",
                    enabled: sub.features.customBranding,
                    tier: "Growth+",
                  },
                  {
                    label: "Multi-college owner & teacher logins",
                    enabled: sub.features.multiCollege,
                    tier: "Unlimited",
                  },
                  {
                    label: "Public college website & timetable page",
                    enabled: Boolean(sub.features.publicSite),
                    tier: "Unlimited",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-[6px] border ${
                      item.enabled
                        ? "border-primary/30 bg-primary-soft/40 text-text-main"
                        : "border-border bg-background text-text-muted"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {item.enabled ? (
                        <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-warning-text shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </span>
                    {!item.enabled && (
                      <span className="px-1.5 py-0.5 rounded bg-warning-bg text-warning-text text-[10px] font-semibold shrink-0">
                        {item.tier}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
            </div>
          )}

          {activeTab === "billing" && (
            <div role="tabpanel" className="space-y-5">
              {/* Renewal Instructions */}
              <Card className="p-5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    <h3 className="font-serif font-semibold text-base text-text-main">
                      Renewal &amp; Bank Transfer Instructions
                    </h3>
                  </div>
                  {platform?.bankDetails && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(platform.bankDetails);
                        setCopiedBank(true);
                        setTimeout(() => setCopiedBank(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-border bg-background text-[11px] font-medium text-text-main hover:border-primary cursor-pointer"
                    >
                      {copiedBank ? (
                        <>
                          <Check className="w-3 h-3 text-primary" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy Bank Details
                        </>
                      )}
                    </button>
                  )}
                </div>
                <p className="text-xs text-text-muted mb-3">
                  Pay by bank transfer or cash to {platform?.businessName || "Platform Admin"}, then click{" "}
                  <span className="font-semibold text-text-main">I Have Paid</span> with your reference number.
                </p>
                {platform?.bankDetails ? (
                  <pre className="whitespace-pre-wrap text-xs bg-background border border-border rounded-[6px] p-3 text-text-main font-mono">
                    {platform.bankDetails}
                  </pre>
                ) : (
                  <div className="text-xs text-text-muted italic">
                    Contact platform support to obtain bank transfer details.
                  </div>
                )}
                {(platform?.phone || platform?.email) && (
                  <div className="text-xs text-text-muted mt-2">
                    Support: {[platform.phone, platform.email].filter(Boolean).join(" • ")}
                  </div>
                )}
              </Card>

              {/* Available Plans (Bank Transfer) */}
          {plans.length > 0 && (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-serif font-semibold text-base text-text-main">
                    Available Plans (Bank Transfer)
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Select a plan to renew or upgrade via bank transfer (save 10% on yearly).
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-[6px] border border-border bg-background">
                  <button
                    type="button"
                    onClick={() => setPlanCycle("monthly")}
                    className={`px-3 py-1 rounded-[4px] text-xs font-medium cursor-pointer ${
                      planCycle === "monthly"
                        ? "bg-primary text-on-primary"
                        : "text-text-muted hover:text-text-main"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanCycle("yearly")}
                    className={`px-3 py-1 rounded-[4px] text-xs font-medium cursor-pointer ${
                      planCycle === "yearly"
                        ? "bg-primary text-on-primary"
                        : "text-text-muted hover:text-text-main"
                    }`}
                  >
                    Yearly
                  </button>
                    <button
                      type="button"
                      onClick={() => setPlanCycle("one_time")}
                      className={`px-3 py-1 rounded-[4px] text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
                        planCycle === "one_time"
                          ? "bg-primary text-on-primary"
                          : "text-text-muted hover:text-text-main"
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      One-time
                    </button>
                </div>
              </div>
              {planCycle === "one_time" ? (
                <div className="p-5 rounded-[6px] border border-border bg-background space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-warning-bg text-warning-text border border-warning-border text-xs font-semibold">
                    <Lock className="w-3.5 h-3.5" />
                    <span>One-time Payment Locked</span>
                  </div>
                  <p className="text-sm text-text-main font-medium">
                    Please contact our team directly for one-time licensing and custom pricing.
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <a
                      href="tel:0751230001"
                      className="px-3.5 py-2 rounded-[6px] bg-primary text-on-primary font-medium hover:bg-primary-hover"
                    >
                      Call / WhatsApp: 0751230001
                    </a>
                    <a
                      href="mailto:sharfrasaqsan@gmail.com"
                      className="px-3.5 py-2 rounded-[6px] border border-border bg-surface text-text-main font-medium hover:border-primary"
                    >
                      Email: sharfrasaqsan@gmail.com
                    </a>
                  </div>
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {plans.map((pl) => {
                  const price =
                    planCycle === "yearly" ? pl.yearlyPrice : pl.monthlyPrice;
                  const isCurrent = sub?.planId === pl.id && sub?.billingCycle === planCycle;
                  return (
                    <div
                      key={pl.id}
                      className={`p-4 rounded-[6px] border flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? "border-primary bg-primary-soft/40"
                          : "border-border bg-background"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-serif font-semibold text-base text-text-main">
                            {pl.name}
                          </div>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-[4px] bg-primary-soft text-primary text-[10px] font-semibold uppercase">
                              Current
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-text-muted mt-0.5 tabular-nums">
                          {pl.maxStudents !== null
                            ? `Up to ${pl.maxStudents} students`
                            : "Unlimited students"}
                        </div>
                        <div className="text-lg font-semibold text-text-main tabular-nums mt-2">
                          {formatLKR(price)}{" "}
                          <span className="text-xs font-normal text-text-muted">
                            {`/ ${planCycle === "yearly" ? "year" : "month"}`}
                          </span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant={isCurrent ? "secondary" : "primary"}
                        onClick={() => openPaidSheetForPlan(pl, planCycle)}
                        className="w-full"
                      >
                        <Landmark className="w-3.5 h-3.5 mr-1.5" />
                        {isCurrent ? "Renew via Bank Transfer" : "Pay via Bank Transfer"}
                      </Button>
                    </div>
                  );
                })}
              </div>
              )}
            </Card>
          )}

          {/* Payment History */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <CreditCard className="w-4 h-4 text-primary" />
              <h3 className="font-serif font-semibold text-base text-text-main">
                Payment History ({payments.length})
              </h3>
            </div>
            {payments.length === 0 ? (
              <div className="text-xs text-text-muted py-3">
                No subscription payments recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {payments.map((pm) => (
                  <div
                    key={pm.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-text-main flex items-center gap-2 flex-wrap">
                        <span className="font-mono">{pm.receiptNo}</span>
                        <span className="font-semibold tabular-nums">{formatLKR(pm.amount)}</span>
                        <span className="uppercase text-text-muted">{pm.method}</span>
                        {pm.isReversal && (
                          <span className="px-1.5 py-0.5 rounded bg-danger-bg text-danger-text text-[10px] font-semibold">
                            Reversal
                          </span>
                        )}
                      </div>
                      <div className="text-text-muted mt-0.5 tabular-nums">
                        Paid {pm.paidOn}
                        {pm.periodFrom && pm.periodTo
                          ? ` • Covers ${pm.periodFrom} → ${pm.periodTo}`
                          : ""}
                        {pm.reference ? ` • Ref: ${pm.reference}` : ""}
                      </div>
                    </div>
                    <a
                      href={`/api/owner/subscription/receipt/${encodeURIComponent(pm.receiptNo)}/pdf`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-border bg-surface text-text-main hover:bg-background font-medium shrink-0 self-start sm:self-auto"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Receipt
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>
            </div>
          )}
        </div>
      )}

      <BottomSheet
        open={paidSheetOpen}
        onClose={() => !sendingNotice && setPaidSheetOpen(false)}
        title="Notify Platform of Payment"
      >
        <form onSubmit={handleIHavePaid} className="flex flex-col gap-3.5">
          <p className="text-xs text-text-muted">
            This notifies the super admin to verify your bank transfer and extend or update your subscription.
          </p>
          {plans.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="paid-plan" label="Plan">
                <select
                  id="paid-plan"
                  value={selectedPlanId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedPlanId(nextId);
                    const matched = plans.find((p) => p.id === nextId);
                    if (matched) {
                      setTransferAmount(
                        String(
                          selectedCycle === "yearly" ? matched.yearlyPrice : matched.monthlyPrice
                        )
                      );
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-[6px] border border-border bg-surface text-sm text-text-main"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="paid-cycle" label="Billing Cycle">
                <select
                  id="paid-cycle"
                  value={selectedCycle}
                  onChange={(e) => {
                    const nextCycle = e.target.value as "monthly" | "yearly" | "one_time";
                    setSelectedCycle(nextCycle);
                    const matched = plans.find((p) => p.id === selectedPlanId);
                    if (matched) {
                      setTransferAmount(
                        String(
                          nextCycle === "one_time"
                            ? matched.oneTimePrice ?? matched.monthlyPrice
                            : nextCycle === "yearly"
                            ? matched.yearlyPrice
                            : matched.monthlyPrice
                        )
                      );
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-[6px] border border-border bg-surface text-sm text-text-main"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="one_time">One-time</option>
                </select>
              </Field>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="paid-amount" label="Amount Transferred (LKR)">
              <Input
                id="paid-amount"
                type="number"
                min={1}
                step="any"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="e.g. 10000"
              />
            </Field>
            <Field id="paid-date" label="Transfer Date">
              <Input
                id="paid-date"
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </Field>
          </div>
          <Field id="paid-ref" label="Bank Transfer Reference (optional)">
            <Input
              id="paid-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. TMS-YourCollegeName"
            />
          </Field>
          <Field id="paid-proof" label="Bank Transfer Proof (PDF or Image, optional, max 5 MB)">
            <div className="flex items-center justify-between gap-2 min-h-[42px] px-3 py-2 rounded-[6px] border border-dashed border-border bg-background hover:border-primary text-xs">
              <button
                type="button"
                onClick={() => proofInputRef.current?.click()}
                className="flex-1 flex items-center justify-between gap-2 text-left min-w-0 cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0 text-text-main">
                  <FileUp className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate">
                    {proofFile ? proofFile.name : "Attach slip or receipt (PDF, JPG, PNG)"}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-[4px] border border-border bg-surface text-[11px] font-medium text-text-main shrink-0">
                  Browse
                </span>
              </button>
              <input
                ref={proofInputRef}
                id="paid-proof"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </div>
          </Field>
          <Field id="paid-note" label="Note (optional)">
            <Input
              id="paid-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Paid via Commercial Bank online transfer"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setPaidSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={sendingNotice}>
              {sendingNotice ? "Sending..." : "Send Payment Notice"}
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
    </OwnerShell>
  );
}
