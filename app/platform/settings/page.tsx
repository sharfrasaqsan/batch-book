"use client";

import React, { useEffect, useState } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Field } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { Upload, Building2 } from "lucide-react";

export default function PlatformSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bankDetails, setBankDetails] = useState("");
  const [trialDays, setTrialDays] = useState("14");
  const [graceDays, setGraceDays] = useState("7");
  const [reminderDays, setReminderDays] = useState("7,3,1");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/platform/settings");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load settings.");
        const s = data.settings;
        setBusinessName(s.businessName || "");
        setAddress(s.address || "");
        setPhone(s.phone || "");
        setEmail(s.email || "");
        setLogoUrl(s.logoUrl || null);
        setBankDetails(s.bankDetails || "");
        setTrialDays(String(s.trialDays ?? 14));
        setGraceDays(String(s.graceDays ?? 7));
        setReminderDays(s.reminderDays || "7,3,1");
      } catch (err: any) {
        setToast({ text: err?.message || "Failed to load settings.", variant: "danger" });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/platform/settings/logo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload logo.");
      setLogoUrl(data.logoUrl);
      setToast({ text: "Platform logo updated.", variant: "success" });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to upload logo.", variant: "danger" });
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/platform/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          address,
          phone,
          email,
          bankDetails,
          trialDays: Number(trialDays),
          graceDays: Number(graceDays),
          reminderDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings.");
      setToast({ text: "Billing settings saved.", variant: "success" });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to save settings.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <PlatformShell pageTitle="Billing Settings">
      <PageHeader
        title="Billing Settings"
        subtitle="Platform business details, bank transfer instructions, and trial/grace defaults."
      />

      {loading ? (
        <Skeleton className="h-64 w-full rounded-[6px]" />
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4">
            <Card className="p-5 flex flex-col items-center text-center gap-3">
              <div className="w-24 h-24 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] flex items-center justify-center overflow-hidden">
                {logoUrl ? (
                  <img src={logoUrl} alt="Platform Logo" className="w-full h-full object-contain p-1.5" />
                ) : (
                  <Building2 className="w-10 h-10 text-[#5F6670]" strokeWidth={1.75} />
                )}
              </div>
              <label className="cursor-pointer">
                <span className="inline-flex items-center px-3.5 py-2 text-xs font-medium border border-[#E4E1DA] bg-[#FFFFFF] text-[#1C1F23] rounded-[6px] hover:bg-[#FAF9F6] transition-colors min-h-[44px]">
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  {uploadingLogo ? "Uploading..." : "Upload Platform Logo"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                />
              </label>
              <p className="text-[11px] text-[#5F6670]">
                Shown on platform subscription receipt PDFs.
              </p>
            </Card>
          </div>

          <div className="lg:col-span-8 flex flex-col gap-4">
            <Card className="p-5 grid gap-4">
              <Field id="biz-name" label="Platform Business Name" required>
                <Input
                  id="biz-name"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </Field>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field id="biz-phone" label="Phone">
                  <Input
                    id="biz-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <Field id="biz-email" label="Email">
                  <Input
                    id="biz-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
              </div>
              <Field id="biz-address" label="Business Address">
                <Input
                  id="biz-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
              <Field
                id="bank-details"
                label="Bank Transfer / Payment Instructions"
                hint="Shown to college owners on More → Subscription"
              >
                <Textarea
                  id="bank-details"
                  rows={4}
                  value={bankDetails}
                  onChange={(e) => setBankDetails(e.target.value)}
                  placeholder={"Bank: Commercial Bank\nAccount Name: ...\nAccount No: ...\nBranch: ..."}
                />
              </Field>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field id="trial-days" label="Default Trial Days" required>
                  <Input
                    id="trial-days"
                    type="number"
                    min="0"
                    value={trialDays}
                    onChange={(e) => setTrialDays(e.target.value)}
                    required
                  />
                </Field>
                <Field id="grace-days" label="Grace Period Days" required>
                  <Input
                    id="grace-days"
                    type="number"
                    min="0"
                    value={graceDays}
                    onChange={(e) => setGraceDays(e.target.value)}
                    required
                  />
                </Field>
                <Field id="reminder-days" label="Reminder Days" required>
                  <Input
                    id="reminder-days"
                    value={reminderDays}
                    onChange={(e) => setReminderDays(e.target.value)}
                    placeholder="7,3,1"
                    required
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Settings"}
                </Button>
              </div>
            </Card>
          </div>
        </form>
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
