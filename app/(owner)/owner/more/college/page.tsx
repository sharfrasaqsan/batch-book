"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { OwnerShell, updateOwnerShellBranding } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { Skeleton } from "@/components/ui/Skeleton";
import { ArrowLeft, Upload, Building2, ExternalLink, Globe, Copy, Check } from "lucide-react";
import { buildCollegePublicUrl } from "@/lib/tenant-domain";
import type { CollegeProfile } from "@/types";

export default function CollegeProfilePage() {
  const [profile, setProfile] = useState<CollegeProfile>({
    name: "",
    logoUrl: "",
    address: "",
    phone: "",
    email: "",
    aboutText: "",
    openingHours: "",
    updatedAt: "",
  });

  const [collegeSlug, setCollegeSlug] = useState("");
  const [publicSiteEnabled, setPublicSiteEnabled] = useState<boolean | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/owner/settings/college");
        if (res.ok) {
          const data = await res.json();
          if (data.profile) {
            setProfile(data.profile);
            if (data.profile.slug) setCollegeSlug(data.profile.slug);
            if (typeof data.profile.publicSiteEnabled === "boolean") {
              setPublicSiteEnabled(data.profile.publicSiteEnabled);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load college profile:", err);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!profile.name.trim() || !profile.address.trim() || !profile.phone.trim() || !profile.email.trim()) {
      setErrorMessage("Please complete all required fields (Name, Address, Phone, Email).");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch("/api/owner/settings/college", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          address: profile.address,
          phone: profile.phone,
          email: profile.email,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update college profile.");
      }

      setProfile((prev) => ({
        ...prev,
        ...data.profile,
        logoUrl: data.profile?.logoUrl ?? prev.logoUrl,
      }));
      updateOwnerShellBranding({
        collegeName: data.profile?.name || profile.name,
        ...(data.profile?.logoUrl ? { collegeLogo: data.profile.logoUrl } : {}),
      });
      setSuccessMessage("College profile updated successfully.");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setErrorMessage("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/owner/settings/college/logo", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload logo.");
      }

      setProfile((prev) => ({
        ...prev,
        logoUrl: data.logoUrl,
        ...(data.logoPath ? { logoPath: data.logoPath } : {}),
      }));
      updateOwnerShellBranding({ collegeLogo: data.logoUrl });
      setSuccessMessage("Logo uploaded and updated successfully.");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to upload logo.");
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  return (
    <OwnerShell pageTitle="College Profile" maxWidth="wide">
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
        title="College Profile"
        subtitle="Public branding, contact details & operating hours"
      />

      {successMessage && (
        <div className="mb-4">
          <Toast message={successMessage} variant="success" onDismiss={() => setSuccessMessage("")} />
        </div>
      )}
      {errorMessage && (
        <div className="mb-4">
          <Toast message={errorMessage} variant="danger" onDismiss={() => setErrorMessage("")} />
        </div>
      )}

      {!loading && collegeSlug && (() => {
        const publicUrl = buildCollegePublicUrl(
          collegeSlug,
          undefined,
          typeof window !== "undefined" ? window.location.host : undefined
        );
        return (
          <Card className="mb-4 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-primary/30 bg-primary-soft/30">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-text-main">
                    Public College Website
                  </span>
                  {publicSiteEnabled !== null && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        publicSiteEnabled
                          ? "bg-success-bg text-success"
                          : "bg-background text-text-muted border border-border"
                      }`}
                    >
                      {publicSiteEnabled ? "ON" : "OFF"}
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono text-primary truncate">
                  {publicUrl}
                </div>
                <div className="text-[11px] text-text-muted mt-0.5">
                  {publicSiteEnabled === false
                    ? "Currently turned off (Unlimited plan feature or contact platform admin)."
                    : "College details, logo, classes, faculty, and timetable sync here automatically."}
                </div>
              </div>
            </div>
            {publicSiteEnabled !== false && (
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1 text-success" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 mr-1" />
                      Copy URL
                    </>
                  )}
                </Button>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center min-h-[36px] px-3 py-1.5 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors"
                >
                  Open Public Site
                  <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                </a>
              </div>
            )}
          </Card>
        );
      })()}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4">
            <Card className="p-5 flex flex-col items-center gap-3">
              <Skeleton className="w-24 h-24" />
              <Skeleton className="h-10 w-32" />
              <Skeleton variant="text" className="w-48" />
            </Card>
          </div>
          <div className="lg:col-span-8 space-y-4">
            <Card className="p-5 space-y-4">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Logo Card */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <Card className="p-5 flex flex-col items-center text-center gap-3">
            <div className="w-24 h-24 rounded-[6px] border border-border bg-background flex items-center justify-center overflow-hidden relative">
              {profile.logoUrl ? (
                <Image
                  src={profile.logoUrl}
                  alt="College Logo"
                  fill
                  className="object-contain p-1.5"
                  unoptimized
                />
              ) : (
                <Building2 className="w-10 h-10 text-text-muted" strokeWidth={1.75} />
              )}
            </div>

            <label className="cursor-pointer">
              <span className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium border border-border bg-surface text-text-main rounded-[6px] hover:bg-background transition-colors min-h-[44px]">
                <Upload className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                {uploadingLogo ? "Uploading..." : "Upload Logo"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
                disabled={uploadingLogo}
              />
            </label>
            <p className="text-[11px] text-text-muted leading-relaxed">
              Square or horizontal logo PNG / JPG. Displayed on salary payment vouchers, student receipts, and the public college website.
            </p>
          </Card>
        </div>

        {/* Right Column: Basic Info & Save Action */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <Card className="flex flex-col gap-3.5 p-5">
            <Field id="college-name" label="College Name" required>
              <Input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="e.g. Apex Academic Institute"
                disabled={loading || saving}
              />
            </Field>

            <Field id="college-address" label="Campus Address" required>
              <Input
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                placeholder="e.g. 142 Galle Road, Colombo 03"
                disabled={loading || saving}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Field id="college-phone" label="Contact Telephone" required>
                <Input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="e.g. +94 11 234 5678"
                  disabled={loading || saving}
                />
              </Field>

              <Field id="college-email" label="Official Email Address" required>
                <Input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  placeholder="e.g. info@apexcollege.lk"
                  disabled={loading || saving}
                />
              </Field>
            </div>

            <Field id="opening-hours" label="Opening Hours" hint="Weekly operational schedule">
              <Input
                value={profile.openingHours}
                onChange={(e) => setProfile({ ...profile, openingHours: e.target.value })}
                placeholder="e.g. Mon-Sat: 8:00 AM - 6:00 PM, Sun: 8:00 AM - 1:00 PM"
                disabled={loading || saving}
              />
            </Field>

            <Field id="college-about" label="Short About Text" hint="Brief overview shown on the public site">
              <Textarea
                rows={3}
                value={profile.aboutText}
                onChange={(e) => setProfile({ ...profile, aboutText: e.target.value })}
                placeholder="State the college mission, faculties, and academic goals..."
                disabled={loading || saving}
              />
            </Field>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:w-auto px-6 h-10"
              loading={saving}
              disabled={loading || saving}
            >
              Save College Profile
            </Button>
          </div>
        </div>
      </form>
      )}
    </OwnerShell>
  );
}
