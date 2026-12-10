"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatLKR } from "@/lib/money";
import {
  CreditCard,
  Download,
  RotateCcw,
  Calendar,
  Gift,
  XCircle,
  CheckCircle2,
} from "lucide-react";

interface PlanOption {
  id: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  priceOneTime: number | null;
  oneTimeTermMonths: number | null;
  maxStudents: number | null;
  active: boolean;
}

interface SubscriptionDetail {
  id: string;
  collegeId: string;
  planId: string;
  planName: string;
  maxStudents: number | null;
  billingCycle: "monthly" | "yearly" | "one_time";
  price: number;
  status: "trial" | "active" | "cancelled";
  isComplimentary: boolean;
  isLifetime?: boolean;
  trialEndsOn: string | null;
  anchorDate: string | null;
  currentPeriodStart: string | null;
  paidThrough: string | null;
  cancelledAt: string | null;
  notes: string;
  accessState: "trial" | "active" | "grace" | "locked" | "suspended" | "complimentary";
  effectiveEndDate: string | null;
  daysLeft: number | null;
}

interface PaymentRow {
  id: string;
  amount: number;
  method: "bank" | "cash" | "other";
  reference: string;
  paidOn: string;
  periodsCovered: number;
  periodFrom: string | null;
  periodTo: string | null;
  receiptNo: string;
  recordedBy: string;
  isReversal: boolean;
  note: string;
}

function accessChip(state: SubscriptionDetail["accessState"]) {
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

export function CollegeSubscriptionPanel({
  collegeId,
  onNotify,
}: {
  collegeId: string;
  onNotify: (text: string, variant: "success" | "danger") => void;
}) {
  const [sub, setSub] = useState<SubscriptionDetail | null>(null);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [planId, setPlanId] = useState("");
  const [cycle, setCycle] = useState<"monthly" | "yearly" | "one_time">("monthly");
  const [customPrice, setCustomPrice] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  // Record Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payCycle, setPayCycle] = useState<"monthly" | "yearly" | "one_time">("monthly");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"bank" | "cash" | "other">("bank");
  const [payRef, setPayRef] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payPeriods, setPayPeriods] = useState("1");
  const [payNote, setPayNote] = useState("");
  const [recordingPay, setRecordingPay] = useState(false);

  // Adjust Dates / Trial modal
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjPaidThrough, setAdjPaidThrough] = useState("");
  const [adjTrialEndsOn, setAdjTrialEndsOn] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [savingAdjust, setSavingAdjust] = useState(false);

  // Reverse Payment modal
  const [reverseTarget, setReverseTarget] = useState<PaymentRow | null>(null);
  const [reverseNote, setReverseNote] = useState("");
  const [reversing, setReversing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load subscription.");
      setSub(data.subscription);
      setPlans(data.plans || []);
      setPayments(data.payments || []);
      if (data.subscription) {
        setPlanId(data.subscription.planId);
        setCycle(data.subscription.billingCycle);
        setCustomPrice(String(data.subscription.price));
        setAdjPaidThrough(data.subscription.paidThrough || "");
        setAdjTrialEndsOn(data.subscription.trialEndsOn || "");
      }
    } catch (err: any) {
      onNotify(err?.message || "Failed to load subscription.", "danger");
    } finally {
      setLoading(false);
    }
  }, [collegeId, onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  function handlePlanOrCycleChange(
    nextPlanId: string,
    nextCycle: "monthly" | "yearly" | "one_time"
  ) {
    setPlanId(nextPlanId);
    setCycle(nextCycle);
    const found = plans.find((p) => p.id === nextPlanId);
    if (found) {
      const nextPrice =
        nextCycle === "yearly"
          ? found.priceYearly
          : nextCycle === "one_time"
          ? found.priceOneTime ?? found.priceMonthly
          : found.priceMonthly;
      setCustomPrice(String(nextPrice));
    }
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_plan",
          planId,
          billingCycle: cycle,
          price: Number(customPrice),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update plan.");
      onNotify("Subscription plan updated.", "success");
      await load();
    } catch (err: any) {
      onNotify(err?.message || "Failed to update plan.", "danger");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handlePatchAction(payload: Record<string, unknown>, successMsg: string) {
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Operation failed.");
      onNotify(successMsg, "success");
      await load();
    } catch (err: any) {
      onNotify(err?.message || "Operation failed.", "danger");
    }
  }

  function openRecordPayment() {
    const currentCycle = sub?.billingCycle || "monthly";
    const matchedPlan = plans.find((p) => p.id === sub?.planId);
    const unitPrice =
      currentCycle === "one_time"
        ? matchedPlan?.priceOneTime ?? sub?.price ?? 0
        : sub?.price ?? 0;
    setPayCycle(currentCycle);
    setPayPeriods("1");
    setPayAmount(String(unitPrice));
    setPayMethod("bank");
    setPayRef("");
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote("");
    setPayOpen(true);
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setRecordingPay(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payAmount),
          method: payMethod,
          billingCycle: payCycle,
          reference: payRef,
          paidOn: payDate,
          periodsCovered: Number(payPeriods) || 1,
          note: payNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment.");
      onNotify(`Payment recorded (${data.receiptNo}).`, "success");
      setPayOpen(false);
      await load();
    } catch (err: any) {
      onNotify(err?.message || "Failed to record payment.", "danger");
    } finally {
      setRecordingPay(false);
    }
  }

  async function handleAdjustDates(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdjust(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_dates",
          paidThrough: adjPaidThrough.trim() || null,
          trialEndsOn: adjTrialEndsOn.trim() || null,
          reason: adjReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to adjust dates.");
      onNotify("Subscription dates updated.", "success");
      setAdjustOpen(false);
      setAdjReason("");
      await load();
    } catch (err: any) {
      onNotify(err?.message || "Failed to adjust dates.", "danger");
    } finally {
      setSavingAdjust(false);
    }
  }

  async function handleReversePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!reverseTarget) return;
    setReversing(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/subscription/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isReversal: true,
          reversesPaymentId: reverseTarget.id,
          note: reverseNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reverse payment.");
      onNotify(`Reversal recorded (${data.receiptNo}).`, "success");
      setReverseTarget(null);
      setReverseNote("");
      await load();
    } catch (err: any) {
      onNotify(err?.message || "Failed to reverse payment.", "danger");
    } finally {
      setReversing(false);
    }
  }

  if (loading) {
    return <Skeleton className="h-48 w-full rounded-[6px]" />;
  }

  const chip = sub ? accessChip(sub.accessState) : null;

  return (
    <Card className="p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-serif font-bold text-lg text-text-main">Subscription</h2>
            {chip && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${chip.cls}`}
              >
                {chip.label}
              </span>
            )}
            {sub?.isLifetime && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-primary-soft text-primary">
                Lifetime
              </span>
            )}
            {sub?.status === "cancelled" && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-warning-bg text-warning-text">
                Cancelled
              </span>
            )}
          </div>
          {sub && (
            <div className="mt-1.5 space-y-1">
              <p className="text-xs text-text-muted tabular-nums">
                {sub.planName} ({sub.billingCycle === "one_time" ? "One-time" : sub.billingCycle}) &bull;{" "}
                {formatLKR(sub.price)} &bull;{" "}
                {sub.maxStudents === null ? "Unlimited students" : `Up to ${sub.maxStudents} students`} &bull;{" "}
                {sub.isComplimentary
                  ? "Complimentary (no expiry)"
                  : sub.isLifetime
                  ? "Lifetime access"
                  : sub.paidThrough
                  ? `Paid through ${sub.paidThrough}`
                  : sub.trialEndsOn
                  ? `Trial ends ${sub.trialEndsOn}`
                  : "No dates set"}
                {sub.daysLeft !== null && !sub.isComplimentary && !sub.isLifetime
                  ? sub.daysLeft < 0
                    ? ` (${Math.abs(sub.daysLeft)}d overdue)`
                    : ` (${sub.daysLeft}d left)`
                  : ""}
              </p>
              <p className="text-[11px] text-text-muted">
                {sub.accessState === "locked"
                  ? "Locked: College is blocked except Subscription page. Record a payment or adjust dates to restore access."
                  : sub.accessState === "grace"
                  ? "Grace period: Owner sees a renewal warning banner; locks automatically after the 7-day grace window."
                  : sub.accessState === "suspended"
                  ? "Suspended: Access is blocked regardless of payment status until unsuspended."
                  : sub.accessState === "complimentary"
                  ? "Complimentary: Full access with no billing expiry."
                  : sub.isLifetime
                  ? "Lifetime: Paid in full once; skips expiry reminders and grace/lock cron."
                  : sub.accessState === "trial"
                  ? "14-day free trial: Full access until trial end date."
                  : "Active: Full access through the paid-through date."}
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={openRecordPayment}>
            <CreditCard className="w-3.5 h-3.5 mr-1.5" />
            Record Payment
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setAdjReason("");
              setAdjustOpen(true);
            }}
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5" />
            Adjust Dates
          </Button>
          <Button
            type="button"
            size="sm"
            variant="quiet"
            onClick={() =>
              handlePatchAction(
                { action: "set_complimentary", isComplimentary: !sub?.isComplimentary },
                sub?.isComplimentary ? "Complimentary status removed." : "Marked complimentary."
              )
            }
          >
            <Gift className="w-3.5 h-3.5 mr-1.5" />
            {sub?.isComplimentary ? "Remove Complimentary" : "Mark Complimentary"}
          </Button>
          {sub?.status === "cancelled" ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => handlePatchAction({ action: "reactivate" }, "Subscription reactivated.")}
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              Reactivate Sub
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => {
                if (
                  !window.confirm(
                    "Cancel this subscription? The college will keep access until its current paid-through date and will not auto-renew."
                  )
                ) {
                  return;
                }
                handlePatchAction(
                  { action: "cancel" },
                  "Subscription cancelled (access continues until paid through)."
                );
              }}
            >
              <XCircle className="w-3.5 h-3.5 mr-1.5" />
              Cancel Sub
            </Button>
          )}
        </div>
      </div>

      {/* Plan, Cycle & Custom Price */}
      <form
        onSubmit={handleSavePlan}
        className="grid sm:grid-cols-4 gap-3 items-end pt-4 border-t border-border"
      >
        <Field id="sub-plan" label="Plan">
          <select
            id="sub-plan"
            value={planId}
            onChange={(e) => handlePlanOrCycleChange(e.target.value, cycle)}
            className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {!p.active ? " (Inactive)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field id="sub-cycle" label="Cycle">
          <select
            id="sub-cycle"
            value={cycle}
            onChange={(e) =>
              handlePlanOrCycleChange(planId, e.target.value as "monthly" | "yearly" | "one_time")
            }
            className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
          >
            {(() => {
              const selectedPlan = plans.find((p) => p.id === planId);
              return (
                <>
                  <option value="monthly">
                    Monthly{selectedPlan ? ` (${formatLKR(selectedPlan.priceMonthly)})` : ""}
                  </option>
                  <option value="yearly">
                    Yearly{selectedPlan ? ` (${formatLKR(selectedPlan.priceYearly)})` : ""}
                  </option>
                  <option value="one_time">
                    One-time
                    {selectedPlan?.priceOneTime != null
                      ? ` (${formatLKR(selectedPlan.priceOneTime)})`
                      : " (Custom / Not set)"}
                  </option>
                </>
              );
            })()}
          </select>
        </Field>
        <Field id="sub-price" label="College Price (LKR)">
          <Input
            id="sub-price"
            type="number"
            min="0"
            step="0.01"
            value={customPrice}
            onChange={(e) => setCustomPrice(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" variant="secondary" disabled={savingPlan}>
          {savingPlan ? "Saving..." : "Update Plan & Price"}
        </Button>
        <p className="sm:col-span-4 text-[11px] text-text-muted -mt-1">
          Changes the college&apos;s plan tier, student limit, and future renewal rate without recording a payment.
        </p>
      </form>

      {/* Payment History */}
      <div className="pt-4 border-t border-border">
        <h3 className="text-sm font-semibold text-text-main mb-2">
          Payment History ({payments.length})
        </h3>
        {payments.length === 0 ? (
          <div className="text-xs text-text-muted py-2">No subscription payments recorded yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {payments.map((pm) => (
              <div
                key={pm.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-medium text-text-main flex items-center gap-2 flex-wrap">
                    <span className="font-mono">{pm.receiptNo}</span>
                    <span className="tabular-nums font-semibold">{formatLKR(pm.amount)}</span>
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
                    {pm.note ? ` • ${pm.note}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/api/platform/receipts/${encodeURIComponent(pm.receiptNo)}/pdf`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-border bg-surface text-text-main hover:bg-background font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Receipt PDF
                  </a>
                  {!pm.isReversal && (
                    <Button
                      type="button"
                      size="sm"
                      variant="quiet"
                      onClick={() => {
                        setReverseTarget(pm);
                        setReverseNote("");
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1" />
                      Reverse
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      <BottomSheet
        open={payOpen}
        onClose={() => !recordingPay && setPayOpen(false)}
        title="Record Subscription Payment"
      >
        <form onSubmit={handleRecordPayment} className="flex flex-col gap-3.5">
            <Field id="pay-cycle" label="Billing Cycle" required>
            <select
              id="pay-cycle"
              value={payCycle}
              onChange={(e) => {
                const nextCycle = e.target.value as "monthly" | "yearly" | "one_time";
                setPayCycle(nextCycle);
                const matchedPlan = plans.find((p) => p.id === sub?.planId);
                if (matchedPlan) {
                  const unit =
                    nextCycle === "one_time"
                      ? matchedPlan.priceOneTime ?? sub?.price ?? 0
                      : nextCycle === "yearly"
                      ? matchedPlan.priceYearly
                      : matchedPlan.priceMonthly;
                  setPayAmount(String(unit * (nextCycle === "one_time" ? 1 : Number(payPeriods) || 1)));
                }
              }}
              className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
            >
              {(() => {
                const matchedPlan = plans.find((p) => p.id === sub?.planId);
                return (
                  <>
                    <option value="monthly">
                      Monthly{matchedPlan ? ` (${formatLKR(matchedPlan.priceMonthly)})` : ""}
                    </option>
                    <option value="yearly">
                      Yearly{matchedPlan ? ` (${formatLKR(matchedPlan.priceYearly)})` : ""}
                    </option>
                    <option value="one_time">
                      One-time
                      {matchedPlan?.priceOneTime != null
                        ? ` (${formatLKR(matchedPlan.priceOneTime)})`
                        : " (Custom / Not set)"}
                    </option>
                  </>
                );
              })()}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pay-periods" label="Periods Covered" required>
              <Input
                id="pay-periods"
                type="number"
                min="1"
                max="60"
                disabled={payCycle === "one_time"}
                value={payCycle === "one_time" ? "1" : payPeriods}
                onChange={(e) => {
                  const p = Math.max(1, Number(e.target.value) || 1);
                  setPayPeriods(e.target.value);
                  const matchedPlan = plans.find((pl) => pl.id === sub?.planId);
                  const unit =
                    payCycle === "yearly"
                      ? matchedPlan?.priceYearly ?? sub?.price ?? 0
                      : matchedPlan?.priceMonthly ?? sub?.price ?? 0;
                  setPayAmount(String(unit * p));
                }}
                required
              />
            </Field>
            <Field id="pay-amount" label="Amount (LKR)" required>
              <Input
                id="pay-amount"
                type="number"
                min="0"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="p-2.5 rounded-[6px] bg-background border border-border text-[11px] text-text-muted">
            {payCycle === "one_time"
              ? (() => {
                  const matchedPlan = plans.find((pl) => pl.id === sub?.planId);
                  return matchedPlan?.oneTimeTermMonths
                    ? `Sets billing cycle to One-time and grants access for ${matchedPlan.oneTimeTermMonths} months + issues PDF receipt.`
                    : "Sets billing cycle to One-time and grants Lifetime access (no expiry) + issues PDF receipt.";
                })()
              : `Extends access by ${Number(payPeriods) || 1} ${
                  payCycle === "yearly" ? "year(s)" : "month(s)"
                } from the current paid-through date (or today if expired/trial) & issues a PDF receipt.`}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pay-method" label="Method" required>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as "bank" | "cash" | "other")}
                className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
              >
                <option value="bank">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field id="pay-date" label="Paid On" required>
              <Input
                id="pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field id="pay-ref" label="Bank / Receipt Reference">
            <Input
              id="pay-ref"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="e.g. TXN-984312"
            />
          </Field>
          <Field id="pay-note" label="Note">
            <Input
              id="pay-note"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Optional note"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setPayOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={recordingPay}>
              {recordingPay ? "Recording..." : "Record & Issue Receipt"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      {/* Adjust Dates Modal */}
      <BottomSheet
        open={adjustOpen}
        onClose={() => !savingAdjust && setAdjustOpen(false)}
        title="Adjust Subscription Dates"
      >
        <form onSubmit={handleAdjustDates} className="flex flex-col gap-3.5">
          <Field id="adj-trial" label="Trial Ends On">
            <Input
              id="adj-trial"
              type="date"
              value={adjTrialEndsOn}
              onChange={(e) => setAdjTrialEndsOn(e.target.value)}
            />
          </Field>
          <Field id="adj-paid" label="Paid Through (Inclusive)">
            <Input
              id="adj-paid"
              type="date"
              value={adjPaidThrough}
              onChange={(e) => setAdjPaidThrough(e.target.value)}
            />
          </Field>
          <Field id="adj-reason" label="Reason (required for audit log)" required>
            <Input
              id="adj-reason"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Extended trial by 7 days per owner request"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingAdjust}>
              {savingAdjust ? "Saving..." : "Save Dates"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      {/* Reversing Entry Modal */}
      <BottomSheet
        open={Boolean(reverseTarget)}
        onClose={() => !reversing && setReverseTarget(null)}
        title={`Reverse Payment ${reverseTarget?.receiptNo || ""}`}
      >
        <form onSubmit={handleReversePayment} className="flex flex-col gap-3.5">
          <p className="text-xs text-text-muted">
            Payments are immutable. This creates a negative reversing entry for{" "}
            <span className="font-semibold text-text-main">
              {reverseTarget ? formatLKR(reverseTarget.amount) : ""}
            </span>
            .
          </p>
          <Field id="rev-note" label="Reversal Reason (required)" required>
            <Input
              id="rev-note"
              value={reverseNote}
              onChange={(e) => setReverseNote(e.target.value)}
              placeholder="e.g. Duplicate entry / wrong college"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setReverseTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={reversing}>
              {reversing ? "Reversing..." : "Record Reversal"}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </Card>
  );
}
