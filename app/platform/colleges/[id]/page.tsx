"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { CollegeSubscriptionPanel } from "@/components/platform/CollegeSubscriptionPanel";
import {
  ArrowLeft,
  Mail,
  KeyRound,
  UserPlus,
  Ban,
  CheckCircle2,
  Trash2,
  UserX,
  UserCheck,
  Eye,
  EyeOff,
  ExternalLink,
  CreditCard,
  Globe,
  Users,
  GraduationCap,
  ShieldAlert,
} from "lucide-react";
import { buildCollegePublicUrl } from "@/lib/tenant-domain";

type CollegeDetailTab = "subscription" | "profile" | "owners" | "teachers" | "danger";

interface CollegeDetail {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  address: string;
  phone: string;
  status: "active" | "suspended";
  public_site_enabled?: boolean;
}

interface OwnerRow {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  active: boolean;
}

interface TeacherSummary {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

export default function PlatformCollegeDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const collegeId = params.id;

  const [college, setCollege] = useState<CollegeDetail | null>(null);
  const [activeTab, setActiveTab] = useState<CollegeDetailTab>("subscription");
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [timezone, setTimezone] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [togglingPublicSite, setTogglingPublicSite] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingCollege, setDeletingCollege] = useState(false);

  const [ownerToRemove, setOwnerToRemove] = useState<OwnerRow | null>(null);
  const [ownerActionLoading, setOwnerActionLoading] = useState<string | null>(null);

  const [newOwnerName, setNewOwnerName] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newOwnerPassword, setNewOwnerPassword] = useState("");
  const [showNewOwnerPassword, setShowNewOwnerPassword] = useState(false);
  const [addingOwner, setAddingOwner] = useState(false);

  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load college.");
      setCollege(data.college);
      setName(data.college.name || "");
      setSlug(data.college.slug || "");
      setTimezone(data.college.timezone || "");
      setAddress(data.college.address || "");
      setPhone(data.college.phone || "");
      setOwners(data.owners || []);
      setTeachers(data.teachers || []);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load college.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [collegeId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: slug.trim().toLowerCase(),
          timezone: timezone.trim(),
          address,
          phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update college.");
      setToast({ text: "College details updated.", variant: "success" });
      await loadDetail();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to update college.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublicSite() {
    if (!college || togglingPublicSite) return;
    const nextVal = !Boolean(college.public_site_enabled);
    setTogglingPublicSite(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicSiteEnabled: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update public website setting.");
      setCollege((prev) =>
        prev ? { ...prev, public_site_enabled: Boolean(data.college?.public_site_enabled) } : prev
      );
      setToast({
        text: nextVal ? "Public college website enabled." : "Public college website disabled.",
        variant: "success",
      });
    } catch (err: any) {
      setToast({
        text: err?.message || "Failed to update public website setting.",
        variant: "danger",
      });
    } finally {
      setTogglingPublicSite(false);
    }
  }

  async function handleToggleStatus() {
    if (!college) return;
    setUpdatingStatus(true);
    const nextStatus = college.status === "active" ? "suspended" : "active";
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status.");
      setToast({
        text: nextStatus === "suspended" ? "College suspended." : "College reactivated.",
        variant: "success",
      });
      setConfirmStatusOpen(false);
      await loadDetail();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to update status.", variant: "danger" });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddOwner(e: React.FormEvent) {
    e.preventDefault();
    setAddingOwner(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/owners`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          fullName: newOwnerName,
          email: newOwnerEmail,
          ...(newOwnerPassword.trim() ? { password: newOwnerPassword.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add owner.");
      setToast({ text: data.message || "Owner added.", variant: "success" });
      setNewOwnerName("");
      setNewOwnerEmail("");
      setNewOwnerPassword("");
      setShowNewOwnerPassword(false);
      await loadDetail();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to add owner.", variant: "danger" });
    } finally {
      setAddingOwner(false);
    }
  }

  async function handleOwnerEmailAction(email: string, action: "resend_invite" | "reset_password") {
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/owners`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send email.");
      setToast({ text: data.message, variant: "success" });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to send email.", variant: "danger" });
    }
  }

  async function handleToggleOwnerActive(owner: OwnerRow) {
    setOwnerActionLoading(owner.membershipId);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}/owners`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipId: owner.membershipId, active: !owner.active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update owner status.");
      setToast({ text: data.message, variant: "success" });
      await loadDetail();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to update owner status.", variant: "danger" });
    } finally {
      setOwnerActionLoading(null);
    }
  }

  async function handleRemoveOwner() {
    if (!ownerToRemove) return;
    setOwnerActionLoading(ownerToRemove.membershipId);
    try {
      const res = await fetch(
        `/api/platform/colleges/${collegeId}/owners?membershipId=${encodeURIComponent(
          ownerToRemove.membershipId
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove owner.");
      setToast({ text: data.message || "Owner removed.", variant: "success" });
      setOwnerToRemove(null);
      await loadDetail();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to remove owner.", variant: "danger" });
    } finally {
      setOwnerActionLoading(null);
    }
  }

  async function handleDeleteCollege(e: React.FormEvent) {
    e.preventDefault();
    if (!college) return;
    setDeletingCollege(true);
    try {
      const res = await fetch(`/api/platform/colleges/${collegeId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: deleteConfirmText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete college.");
      router.push("/platform");
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to delete college.", variant: "danger" });
      setDeletingCollege(false);
    }
  }

  return (
    <PlatformShell pageTitle="College Detail">
      <div className="mb-4">
        <Link
          href="/platform"
          className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Colleges</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4">
          <Skeleton className="h-40 w-full rounded-[6px]" />
          <Skeleton className="h-40 w-full rounded-[6px]" />
        </div>
      ) : !college ? (
        <Card className="p-6 text-sm text-text-muted">College not found.</Card>
      ) : (
        <div className="grid gap-6">
          <PageHeader
            title={college.name}
            subtitle={`Subdomain: ${buildCollegePublicUrl(
              college.slug,
              undefined,
              typeof window !== "undefined" ? window.location.host : null
            ).replace(/^https?:\/\//, "")} • Timezone: ${college.timezone}`}
            action={
              <Button
                type="button"
                variant={college.status === "active" ? "danger" : "primary"}
                onClick={() => setConfirmStatusOpen(true)}
              >
                {college.status === "active" ? (
                  <>
                    <Ban className="w-4 h-4 mr-1.5" />
                    Suspend College
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-1.5" />
                    Reactivate College
                  </>
                )}
              </Button>
            }
          />

          {/* Section Tabs */}
          <div
            role="tablist"
            aria-label="College management sections"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border"
          >
            {(
              [
                { id: "subscription", label: "Subscription", icon: CreditCard },
                { id: "profile", label: "Profile & Website", icon: Globe },
                { id: "owners", label: `Owners (${owners.length})`, icon: Users },
                { id: "teachers", label: `Teachers (${teachers.length})`, icon: GraduationCap },
                { id: "danger", label: "Danger Zone", icon: ShieldAlert },
              ] as Array<{ id: CollegeDetailTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-[6px] text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    isActive
                      ? tab.id === "danger"
                        ? "border-danger-text text-danger-text bg-danger-bg/40"
                        : "border-primary text-primary bg-primary-soft/40"
                      : "border-transparent text-text-muted hover:text-text-main hover:bg-surface"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === "subscription" && (
            <CollegeSubscriptionPanel
              collegeId={collegeId}
              onNotify={(text, variant) => setToast({ text, variant })}
            />
          )}

          {activeTab === "profile" && (
            <>
              <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="font-serif font-bold text-base text-text-main">
                  Public College Website
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                    college.public_site_enabled
                      ? "bg-primary-soft text-primary"
                      : "bg-surface text-text-muted border border-border"
                  }`}
                >
                  {college.public_site_enabled ? "ON" : "OFF"}
                </span>
              </div>
              <p className="text-xs text-text-muted">
                {college.public_site_enabled
                  ? "Visitors can view this college's public timetable, classes, and faculty."
                  : "Public website is turned off for this college (returns 404). Included in the Unlimited plan or toggleable anytime."}
              </p>
              {college.public_site_enabled && (() => {
                const publicUrl = buildCollegePublicUrl(
                  college.slug,
                  undefined,
                  typeof window !== "undefined" ? window.location.host : undefined
                );
                return (
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline pt-0.5"
                  >
                    <span>{publicUrl.replace(/^https?:\/\//, "")}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                );
              })()}
            </div>
            <Button
              type="button"
              variant={college.public_site_enabled ? "secondary" : "primary"}
              onClick={handleTogglePublicSite}
              disabled={togglingPublicSite}
              className="shrink-0"
            >
              {togglingPublicSite
                ? "Updating..."
                : college.public_site_enabled
                ? "Turn OFF Public Site"
                : "Turn ON Public Site"}
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h2 className="font-serif font-bold text-lg">College Profile</h2>
              {college?.slug && (() => {
                const profilePublicUrl = buildCollegePublicUrl(
                  college.slug,
                  undefined,
                  typeof window !== "undefined" ? window.location.host : null
                );
                return (
                  <a
                    href={profilePublicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <span>{profilePublicUrl}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                );
              })()}
            </div>
            <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4">
              <Field id="edit-name" label="College Name" required>
                <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field id="edit-slug" label="Slug" required>
                <Input
                  id="edit-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  required
                />
              </Field>
              <Field id="edit-timezone" label="Timezone" required>
                <Input
                  id="edit-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="Asia/Colombo"
                  required
                />
              </Field>
              <Field id="edit-phone" label="Phone">
                <Input id="edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field id="edit-address" label="Address" className="sm:col-span-2">
                <Input id="edit-address" value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Card>
            </>
          )}

          {activeTab === "owners" && (
          <Card className="p-5">
            <h2 className="font-serif font-bold text-lg mb-4">Owners</h2>
            <div className="divide-y divide-border mb-5">
              {owners.map((o) => (
                <div
                  key={o.membershipId}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-text-main">{o.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          o.active
                            ? "bg-primary-soft text-primary"
                            : "bg-danger-bg text-danger-text"
                        }`}
                      >
                        {o.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="text-xs text-text-muted">{o.email}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOwnerEmailAction(o.email, "resend_invite")}
                    >
                      <Mail className="w-3.5 h-3.5 mr-1" />
                      Resend Invite
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      onClick={() => handleOwnerEmailAction(o.email, "reset_password")}
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-1" />
                      Send Password Reset
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={ownerActionLoading === o.membershipId}
                      onClick={() => handleToggleOwnerActive(o)}
                    >
                      {o.active ? (
                        <>
                          <UserX className="w-3.5 h-3.5 mr-1" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5 mr-1" />
                          Reactivate
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={ownerActionLoading === o.membershipId}
                      onClick={() => setOwnerToRemove(o)}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              {owners.length === 0 && (
                <div className="py-3 text-sm text-text-muted">No owners assigned.</div>
              )}
            </div>

            <form onSubmit={handleAddOwner} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end pt-3 border-t border-border">
              <Field id="new-owner-name" label="Owner Full Name" required>
                <Input
                  id="new-owner-name"
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  placeholder="Full name"
                  required
                />
              </Field>
              <Field id="new-owner-email" label="Owner Email" required>
                <Input
                  id="new-owner-email"
                  type="email"
                  value={newOwnerEmail}
                  onChange={(e) => setNewOwnerEmail(e.target.value)}
                  placeholder="owner@college.lk"
                  required
                />
              </Field>
              <Field id="new-owner-password" label="Password (optional)">
                <div className="relative">
                  <Input
                    id="new-owner-password"
                    type={showNewOwnerPassword ? "text" : "password"}
                    value={newOwnerPassword}
                    onChange={(e) => setNewOwnerPassword(e.target.value)}
                    placeholder="Min 8 chars (skips email)"
                    minLength={8}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewOwnerPassword((v) => !v)}
                    aria-label={showNewOwnerPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-main"
                  >
                    {showNewOwnerPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </Field>
              <Button type="submit" disabled={addingOwner}>
                <UserPlus className="w-4 h-4 mr-1.5" />
                {addingOwner ? "Adding..." : "Add Owner"}
              </Button>
            </form>
          </Card>
          )}

          {activeTab === "teachers" && (
          <Card className="p-5">
            <h2 className="font-serif font-bold text-lg mb-3">
              Teachers ({teachers.length})
            </h2>
            <p className="text-xs text-text-muted mb-3">
              Names and emails only. Student, fee, salary, and timetable data are isolated to the college.
            </p>
            <div className="divide-y divide-border">
              {teachers.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium text-text-main">{t.name}</span>
                    <span className="text-xs text-text-muted ml-2">{t.email}</span>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      t.active ? "text-primary" : "text-danger-text"
                    }`}
                  >
                    {t.active ? "Active" : "Inactive"}
                  </span>
                </div>
              ))}
              {teachers.length === 0 && (
                <div className="py-3 text-sm text-text-muted">No teachers yet.</div>
              )}
            </div>
          </Card>
          )}

          {activeTab === "danger" && (
          <Card className="p-5 border-danger-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg text-danger-text">
                  Danger Zone
                </h2>
                <p className="text-xs text-text-muted mt-1">
                  Permanently delete this college and all its isolated tenant data. This cannot be undone.
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                Delete College
              </Button>
            </div>
          </Card>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(ownerToRemove)}
        onClose={() => setOwnerToRemove(null)}
        onConfirm={handleRemoveOwner}
        loading={Boolean(ownerToRemove && ownerActionLoading === ownerToRemove.membershipId)}
        title="Remove Owner?"
        description={`Remove ${ownerToRemove?.name} (${ownerToRemove?.email}) as an owner of ${college?.name}? Their login account will remain if they belong to other colleges.`}
        confirmLabel="Remove Owner"
        variant="danger"
      />

      <BottomSheet
        open={deleteOpen}
        onClose={() => !deletingCollege && setDeleteOpen(false)}
        title="Permanently Delete College"
      >
        <form onSubmit={handleDeleteCollege} className="flex flex-col gap-4">
          <p className="text-sm text-text-muted">
            This will permanently delete <span className="font-semibold text-text-main">{college?.name}</span> and all of its classes, students, fees, salaries, and stored assets.
          </p>
          <Field
            id="confirm-delete-name"
            label={`Type "${college?.name}" to confirm`}
            required
          >
            <Input
              id="confirm-delete-name"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={college?.name || ""}
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="quiet"
              disabled={deletingCollege}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={deletingCollege || deleteConfirmText.trim() !== college?.name?.trim()}
            >
              {deletingCollege ? "Deleting..." : "Delete Forever"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={confirmStatusOpen}
        onClose={() => setConfirmStatusOpen(false)}
        onConfirm={handleToggleStatus}
        loading={updatingStatus}
        title={college?.status === "active" ? "Suspend College?" : "Reactivate College?"}
        description={
          college?.status === "active"
            ? `Suspending ${college?.name} immediately blocks all owners and teachers from signing in or accessing data.`
            : `Reactivating ${college?.name} restores access for its active owners and teachers.`
        }
        confirmLabel={college?.status === "active" ? "Suspend" : "Reactivate"}
        variant={college?.status === "active" ? "danger" : "primary"}
      />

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
