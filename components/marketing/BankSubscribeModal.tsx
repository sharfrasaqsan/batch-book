"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Check, CheckCircle2, Copy, FileText, FileUp, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { formatLKR } from "@/lib/money";
import type { PricingPlan } from "@/content/pricing";
import { TurnstileWidget } from "@/components/marketing/TurnstileWidget";

export interface BankSubscribeModalProps {
  open: boolean;
  onClose: () => void;
  plans: PricingPlan[];
  initialPlanId: string;
  initialCycle: "monthly" | "yearly" | "one_time";
}

interface PlatformBankInfo {
  businessName: string;
  phone: string;
  email: string;
  bankDetails: string;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function BankSubscribeModal({
  open,
  onClose,
  plans,
  initialPlanId,
  initialCycle,
}: BankSubscribeModalProps) {
  const [planId, setPlanId] = useState(initialPlanId);
  const [cycle, setCycle] = useState<"monthly" | "yearly" | "one_time">(initialCycle);
  const [bankInfo, setBankInfo] = useState<PlatformBankInfo | null>(null);
  const [loadingBank, setLoadingBank] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const [collegeName, setCollegeName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [paidOn, setPaidOn] = useState(todayISO);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [website, setWebsite] = useState(""); // Honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
  const hasOneTime =
    selectedPlan?.oneTimePrice !== null && selectedPlan?.oneTimePrice !== undefined;
  const effectiveCycle = cycle === "one_time" && !hasOneTime ? "monthly" : cycle;
  const expectedPrice = selectedPlan
    ? effectiveCycle === "one_time"
      ? selectedPlan.oneTimePrice ?? selectedPlan.monthlyPrice
      : effectiveCycle === "yearly"
      ? selectedPlan.yearlyPrice
      : selectedPlan.monthlyPrice
    : 0;

  useEffect(() => {
    if (!open) return;
    setPlanId(initialPlanId);
    setCycle(initialCycle);
    setErrMsg("");
    setSuccessMsg("");
    setProofFile(null);
  }, [open, initialPlanId, initialCycle, plans]);

  useEffect(() => {
    if (!open || bankInfo) return;
    let active = true;
    setLoadingBank(true);
    fetch("/api/public/subscription-info")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setBankInfo({
          businessName: data.businessName || "Tutorial College Manager",
          phone: data.phone || "",
          email: data.email || "",
          bankDetails: data.bankDetails || "",
        });
      })
      .catch(() => {
        if (!active) return;
        setBankInfo({
          businessName: "Tutorial College Manager",
          phone: "",
          email: "",
          bankDetails: "",
        });
      })
      .finally(() => {
        if (active) setLoadingBank(false);
      });
    return () => {
      active = false;
    };
  }, [open, bankInfo]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!proofFile || !proofFile.type.startsWith("image/")) {
      setProofPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(proofFile);
    setProofPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [proofFile]);

  if (!open || !selectedPlan) return null;

  const generatedRef = `TMS-${
    collegeName.trim().replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "YourCollege"
  }`;
  const yearlySaving = selectedPlan.monthlyPrice * 12 - selectedPlan.yearlyPrice;

  async function handleCopyReference() {
    try {
      await navigator.clipboard.writeText(generatedRef);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function handlePlanChange(nextPlanId: string) {
    setPlanId(nextPlanId);
    const nextPlan = plans.find((p) => p.id === nextPlanId);
    if (cycle === "one_time" && (nextPlan?.oneTimePrice === null || nextPlan?.oneTimePrice === undefined)) {
      setCycle("monthly");
    }
  }

  function handleCycleChange(nextCycle: "monthly" | "yearly" | "one_time") {
    setCycle(nextCycle);
  }

  async function handleCopyBankDetails() {
    if (!bankInfo?.bankDetails) return;
    try {
      await navigator.clipboard.writeText(bankInfo.bankDetails);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    if (!proofFile) {
      setErrMsg("Please attach your bank transfer proof (PDF or image).");
      return;
    }
    if (proofFile.size > 5 * 1024 * 1024) {
      setErrMsg("Proof file must be 5 MB or smaller.");
      return;
    }
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("planId", planId);
      formData.append("billingCycle", effectiveCycle);
      formData.append("collegeName", collegeName);
      formData.append("ownerName", ownerName);
      formData.append("ownerEmail", ownerEmail);
      formData.append("phone", phone);
      formData.append("paidOn", paidOn);
      formData.append("website", website);
      formData.append("turnstileToken", turnstileToken);
      formData.append("proof", proofFile);

      const res = await fetch("/api/public/subscription-request", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit bank transfer details.");
      }
      setSuccessMsg(
        data.message ||
          "Bank transfer details received. We will verify your payment and activate your college."
      );
      setTurnstileReset((n) => n + 1);
    } catch (err: any) {
      setErrMsg(err?.message || "Unable to submit bank transfer details.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-text-main/50 p-0 sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bank-subscribe-title"
        className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-[10px] sm:rounded-[8px] border border-border bg-surface text-text-main"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 py-4 border-b border-border bg-background">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Bank Transfer Subscription
            </div>
            <h3
              id="bank-subscribe-title"
              className="font-serif text-lg sm:text-xl font-semibold text-text-main mt-0.5"
            >
              Subscribe to {selectedPlan.name} ({formatLKR(expectedPrice)}
              {effectiveCycle === "one_time"
                ? " one-time"
                : `/${effectiveCycle === "yearly" ? "yr" : "mo"}`}
              )
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bank transfer modal"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[6px] border border-border bg-surface text-text-muted hover:text-text-main cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {successMsg ? (
            <div className="space-y-4">
              <div
                role="status"
                className="p-4 rounded-[6px] border border-primary/30 bg-primary-soft text-primary text-xs sm:text-sm flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1">
                  <div className="font-semibold">Bank transfer notice submitted</div>
                  <p>{successMsg}</p>
                </div>
              </div>
              <p className="text-xs text-text-muted">
                Already have an owner account? You can also manage renewals and download receipts
                from{" "}
                <Link href="/login" className="text-primary font-medium hover:underline">
                  Log in &rarr; Subscription &amp; Billing
                </Link>
                .
              </p>
              <div className="flex justify-end">
                <Button type="button" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Step 1: Plan & Cycle Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-[6px] border border-border bg-background">
                <Field id="sub-plan-select" label="Selected Plan">
                  <select
                    id="sub-plan-select"
                    value={planId}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-[6px] border border-border bg-surface text-sm text-text-main focus:outline-none focus:border-primary"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (
                        {p.studentLimit !== null ? `Up to ${p.studentLimit} students` : "Unlimited"}
                        )
                      </option>
                    ))}
                  </select>
                </Field>

                <Field id="sub-cycle-select" label="Billing Cycle">
                  <div
                    className={`grid gap-1.5 p-1 rounded-[6px] border border-border bg-surface ${
                      hasOneTime ? "grid-cols-3" : "grid-cols-2"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCycleChange("monthly")}
                      className={`min-h-[34px] rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                        effectiveCycle === "monthly"
                          ? "bg-primary text-on-primary"
                          : "text-text-muted hover:text-text-main"
                      }`}
                    >
                      Monthly ({formatLKR(selectedPlan.monthlyPrice)})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycleChange("yearly")}
                      className={`min-h-[34px] rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                        effectiveCycle === "yearly"
                          ? "bg-primary text-on-primary"
                          : "text-text-muted hover:text-text-main"
                      }`}
                    >
                      Yearly ({formatLKR(selectedPlan.yearlyPrice)})
                    </button>
                    {hasOneTime && selectedPlan.oneTimePrice !== null && (
                      <button
                        type="button"
                        onClick={() => handleCycleChange("one_time")}
                        className={`min-h-[34px] rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                          effectiveCycle === "one_time"
                            ? "bg-primary text-on-primary"
                            : "text-text-muted hover:text-text-main"
                        }`}
                      >
                        One-time ({formatLKR(selectedPlan.oneTimePrice)})
                      </button>
                    )}
                  </div>
                </Field>
              </div>

              {/* Step 2: Bank Account Details */}
              <div className="p-4 rounded-[6px] border border-border bg-background space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
                    <Building2 className="w-4 h-4 text-primary" strokeWidth={1.5} />
                    <span>1. Transfer {formatLKR(expectedPrice)} to our bank account</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {bankInfo?.bankDetails && (
                      <button
                        type="button"
                        onClick={handleCopyBankDetails}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-border bg-surface text-[11px] font-medium text-text-main hover:border-primary cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3 h-3 text-primary" strokeWidth={1.75} />
                            Copied Bank
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" strokeWidth={1.5} />
                            Copy Bank Details
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {loadingBank ? (
                  <div className="text-xs text-text-muted">Loading bank details...</div>
                ) : bankInfo?.bankDetails ? (
                  <pre className="whitespace-pre-wrap text-xs bg-surface border border-border rounded-[6px] p-3 text-text-main font-mono">
                    {bankInfo.bankDetails}
                  </pre>
                ) : (
                  <div className="text-xs text-text-muted bg-surface border border-border rounded-[6px] p-3">
                    Contact {bankInfo?.businessName || "our team"}
                    {bankInfo?.phone || bankInfo?.email
                      ? ` (${[bankInfo.phone, bankInfo.email].filter(Boolean).join(" • ")})`
                      : ""}{" "}
                    for bank account details, or upload your transfer proof below once paid.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[6px] border border-primary/30 bg-primary-soft/70 text-xs">
                  <div>
                    <span className="text-text-muted">Use transfer remark: </span>
                    <span className="font-mono font-semibold text-primary">{generatedRef}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyReference}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] border border-primary/30 bg-surface text-[11px] font-medium text-primary cursor-pointer"
                  >
                    {copiedRef ? (
                      <>
                        <Check className="w-3 h-3" strokeWidth={1.75} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" strokeWidth={1.5} />
                        Copy Ref
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Step 3: Submit Bank Transaction Details */}
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="text-xs font-semibold text-text-main">
                  2. Enter your college &amp; bank transfer details
                </div>

                {/* Honeypot */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="sub-website">Website</label>
                  <input
                    id="sub-website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field id="sub-college-name" label="College Name" required>
                    <Input
                      id="sub-college-name"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="e.g. Royal Tutorial College"
                      required
                    />
                  </Field>
                  <Field id="sub-owner-name" label="Owner Full Name" required>
                    <Input
                      id="sub-owner-name"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Nimal Perera"
                      required
                    />
                  </Field>
                  <Field id="sub-owner-email" label="Owner Email (for login)" required>
                    <Input
                      id="sub-owner-email"
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@college.lk"
                      required
                    />
                  </Field>
                  <Field id="sub-phone" label="Phone / WhatsApp" required>
                    <Input
                      id="sub-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="077 123 4567"
                      required
                    />
                  </Field>
                  <Field id="sub-paid-on" label="Transfer Date" required>
                    <Input
                      id="sub-paid-on"
                      type="date"
                      value={paidOn}
                      onChange={(e) => setPaidOn(e.target.value)}
                      required
                    />
                  </Field>
                </div>

                <Field
                  id="sub-proof"
                  label="Bank Transaction Proof (PDF or Image, max 5 MB)"
                  required
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 min-h-[44px] px-3 py-2 rounded-[6px] border border-dashed border-border bg-background hover:border-primary transition-colors text-xs">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 flex items-center justify-between gap-3 text-left min-w-0 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0 text-text-main">
                          <FileUp className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                          <span className="truncate">
                            {proofFile
                              ? `${proofFile.name} (${(proofFile.size / 1024).toFixed(0)} KB)`
                              : "Choose bank slip / receipt (PDF, JPG, PNG, WEBP)"}
                          </span>
                        </span>
                        <span className="px-2.5 py-1 rounded-[4px] border border-border bg-surface text-[11px] font-medium text-text-main shrink-0">
                          {proofFile ? "Change" : "Browse"}
                        </span>
                      </button>
                      {proofFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setProofFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = "";
                          }}
                          aria-label="Remove proof file"
                          className="p-1.5 rounded-[4px] text-danger-text hover:bg-danger-bg cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                      <input
                        ref={fileInputRef}
                        id="sub-proof"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                        onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </div>
                    {proofFile && (
                      <div className="flex items-center gap-3 p-2.5 rounded-[6px] border border-border bg-background">
                        {proofPreviewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={proofPreviewUrl}
                            alt="Bank slip preview"
                            className="w-12 h-12 rounded-[4px] object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-[4px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" strokeWidth={1.5} />
                          </div>
                        )}
                        <div className="min-w-0 text-xs">
                          <div className="font-medium text-text-main truncate">{proofFile.name}</div>
                          <div className="text-text-muted tabular-nums">
                            {(proofFile.size / 1024).toFixed(0)} KB &bull; Ready to upload
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </Field>

                <div className="p-3 rounded-[6px] border border-border bg-background flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-text-main">{selectedPlan.name}</span>
                    <span className="text-text-muted capitalize">
                      {" "}
                      &bull; {effectiveCycle === "one_time" ? "One-time (Pay once, no renewals)" : `${effectiveCycle} billing`}
                    </span>
                    {effectiveCycle === "yearly" && yearlySaving > 0 && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-primary-soft text-primary text-[10px] font-semibold">
                        10% off (Save {formatLKR(yearlySaving)})
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-primary tabular-nums">
                    Total: {formatLKR(expectedPrice)}
                  </div>
                </div>

                <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />

                {errMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-[6px] border border-danger-border bg-danger-bg text-danger-text text-xs"
                  >
                    {errMsg}
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <p className="text-[11px] text-text-muted">
                    Already registered?{" "}
                    <Link href="/login" className="text-primary font-medium hover:underline">
                      Log in to pay from your dashboard
                    </Link>
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={submitting}>
                      Submit Bank Transfer
                    </Button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

