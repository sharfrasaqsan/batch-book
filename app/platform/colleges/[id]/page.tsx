"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { ArrowLeft, Mail, KeyRound, UserPlus, Ban, CheckCircle2 } from "lucide-react";

interface CollegeDetail {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  address: string;
  phone: string;
  logo_path: string | null;
  status: "active" | "suspended";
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
  const collegeId = params.id;

  const [college, setCollege] = useState<CollegeDetail | null>(null);
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [logoPath, setLogoPath] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [newOwnerName, setNewOwnerName] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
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
      setAddress(data.college.address || "");
      setPhone(data.college.phone || "");
      setLogoPath(data.college.logo_path || "");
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
          address,
          phone,
          logoPath: logoPath.trim() ? logoPath.trim() : null,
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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add owner.");
      setToast({ text: data.message || "Owner added.", variant: "success" });
      setNewOwnerName("");
      setNewOwnerEmail("");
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

  return (
    <PlatformShell pageTitle="College Detail">
      <div className="mb-4">
        <Link
          href="/platform"
          className="inline-flex items-center gap-1.5 text-sm text-[#5F6670] hover:text-[#1F5C4D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Colleges</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : !college ? (
        <Card className="p-6 text-sm text-[#5F6670]">College not found.</Card>
      ) : (
        <div className="grid gap-6">
          <PageHeader
            title={college.name}
            subtitle={`Slug: /${college.slug} • Timezone: ${college.timezone}`}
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

          <Card className="p-5">
            <h2 className="font-serif font-bold text-lg mb-4">College Profile</h2>
            <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4">
              <Field id="edit-name" label="College Name" required>
                <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field id="edit-phone" label="Phone">
                <Input id="edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field id="edit-address" label="Address">
                <Input id="edit-address" value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
              <Field id="edit-logo" label="Logo Storage Path (college-assets bucket)">
                <Input
                  id="edit-logo"
                  value={logoPath}
                  onChange={(e) => setLogoPath(e.target.value)}
                  placeholder={`${college.id}/logo.png`}
                />
              </Field>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif font-bold text-lg mb-4">Owners</h2>
            <div className="divide-y divide-[#E5E2DC] dark:divide-[#222830] mb-5">
              {owners.map((o) => (
                <div
                  key={o.membershipId}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-sm">{o.name}</div>
                    <div className="text-xs text-[#5F6670]">{o.email}</div>
                  </div>
                  <div className="flex gap-2">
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
                  </div>
                </div>
              ))}
              {owners.length === 0 && (
                <div className="py-3 text-sm text-[#5F6670]">No owners assigned.</div>
              )}
            </div>

            <form onSubmit={handleAddOwner} className="grid sm:grid-cols-3 gap-3 items-end pt-3 border-t border-[#E5E2DC]">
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
              <Button type="submit" disabled={addingOwner}>
                <UserPlus className="w-4 h-4 mr-1.5" />
                {addingOwner ? "Adding..." : "Add Owner"}
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif font-bold text-lg mb-3">
              Teachers ({teachers.length})
            </h2>
            <p className="text-xs text-[#5F6670] mb-3">
              Names and emails only. Student, fee, salary, and timetable data are isolated to the college.
            </p>
            <div className="divide-y divide-[#E5E2DC] dark:divide-[#222830]">
              {teachers.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{t.name}</span>
                    <span className="text-xs text-[#5F6670] ml-2">{t.email}</span>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      t.active ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {t.active ? "Active" : "Inactive"}
                  </span>
                </div>
              ))}
              {teachers.length === 0 && (
                <div className="py-3 text-sm text-[#5F6670]">No teachers yet.</div>
              )}
            </div>
          </Card>
        </div>
      )}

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
