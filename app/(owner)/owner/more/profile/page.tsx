"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OwnerShell, invalidateOwnerShellAuthCache } from "@/components/layout/OwnerShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { auth } from "@/lib/firebase";
import { performSignOut } from "@/lib/client-auth";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import {
  ShieldCheck,
  GraduationCap,
  CheckCircle2,
  LogOut,
  Mail,
  User as UserIcon,
  KeyRound,
  Building2,
  Users,
  Globe,
  ArrowLeft,
  BookOpen,
  ChevronRight,
} from "lucide-react";

export default function OwnerProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [email, setEmail] = useState("");
  const [isTeacher, setIsTeacher] = useState(false);
  const [teacherName, setTeacherName] = useState("");
  const [phone, setPhone] = useState("");
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const [meRes, tmRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/owner/teaching-mode"),
        ]);
        if (meRes.ok) {
          const meData = await meRes.json();
          setEmail(meData.user?.email || "");
        }
        if (tmRes.ok) {
          const tmData = await tmRes.json();
          setIsTeacher(Boolean(tmData.isTeacher));
          setTeacherName(tmData.teacherName || "");
          setPhone(tmData.phone || "");
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  async function handleSaveTeachingMode(nextIsTeacher: boolean) {
    if (saving) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/owner/teaching-mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isTeacher: nextIsTeacher,
          name: teacherName.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update teaching mode.");
      }

      if (auth.currentUser) {
        try {
          const freshToken = await auth.currentUser.getIdToken(true);
          await fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: freshToken }),
          });
        } catch {
          // non-fatal
        }
      }

      setIsTeacher(nextIsTeacher);
      invalidateOwnerShellAuthCache();
      window.dispatchEvent(
        new CustomEvent("owner-teaching-mode-changed", { detail: { isTeacher: nextIsTeacher } })
      );

      setToast({
        text: nextIsTeacher
          ? "Teaching mode enabled. You can now assign classes to yourself and switch to Teacher View."
          : "Teaching mode disabled. Your historical teaching records are preserved.",
        variant: "success",
      });
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to save profile.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setToast(null);
    if (!currentPassword) {
      setToast({ text: "Please enter your current password.", variant: "danger" });
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setToast({ text: "New password must be at least 8 characters long.", variant: "danger" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setToast({ text: "New password and confirmation do not match.", variant: "danger" });
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      setToast({ text: "You must be signed in to change your password.", variant: "danger" });
      return;
    }
    setPwLoading(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setToast({ text: "Password updated successfully.", variant: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        setToast({ text: "Your current password is incorrect.", variant: "danger" });
      } else {
        setToast({ text: err?.message || "Failed to update password.", variant: "danger" });
      }
    } finally {
      setPwLoading(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await performSignOut(router);
    } catch {
      window.location.replace("/login");
    }
  }

  return (
    <OwnerShell pageTitle="Profile & Settings" maxWidth="wide">
      <div className="mb-2">
        <Link
          href="/owner/more"
          className="inline-flex items-center text-xs font-medium text-[#1F5C4D] hover:underline min-h-[36px]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
          Back to More
        </Link>
      </div>

      <PageHeader
        title="Owner Profile & Settings"
        subtitle="Manage your account details and whether you also teach classes"
      />

      <div className="space-y-6 pb-12">
        {toast && <Toast message={toast.text} variant={toast.variant} />}

        {/* Account Overview */}
        <Card className="p-5 border border-[#E4E1DA] bg-white">
          {loading ? (
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <Skeleton variant="circle" className="w-11 h-11 shrink-0" />
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton variant="text" className="h-3.5 w-48" />
                </div>
              </div>
              <Skeleton className="h-9 w-24" />
            </div>
          ) : (
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-base text-[#1C1F23]">
                      {teacherName || "College Owner"}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-medium">
                      <ShieldCheck className="w-3 h-3" />
                      Owner
                    </span>
                  </div>
                  <p className="text-xs text-[#5F6670] flex items-center gap-1.5 mt-1">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{email || "Signed in"}</span>
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                loading={signingOut}
                disabled={signingOut}
                onClick={handleSignOut}
                className="text-xs h-9 px-3.5"
              >
                {!signingOut && <LogOut className="w-3.5 h-3.5 mr-1.5 text-[#A32A2A]" />}
                <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
              </Button>
            </div>
          )}
        </Card>

        {/* Teaching Mode Card */}
        <Card className="p-5 border border-[#E4E1DA] bg-white space-y-4">
          {loading ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 flex-1">
                <Skeleton className="w-10 h-10 shrink-0" />
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-5 w-24 rounded-full" />
                  </div>
                  <Skeleton variant="text" className="h-3 w-full" />
                  <Skeleton variant="text" className="h-3 w-4/5" />
                </div>
              </div>
              <Skeleton className="h-9 w-40 shrink-0" />
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[6px] bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm text-[#1C1F23]">
                      Owner Teaching Mode
                    </h3>
                    {isTeacher ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F0EC] text-[#1F5C4D]">
                        <CheckCircle2 className="w-3 h-3" />
                        Active Teacher
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F0EFEB] text-[#5F6670]">
                        Owner Only
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5F6670] mt-1 leading-relaxed max-w-xl">
                    Turn this on if you also teach classes. You&apos;ll appear in teacher assignment dropdowns, have your own teaching timetable, and get a one-click <strong>Teacher View</strong> switcher without needing a separate login.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isTeacher && (
                  <Link href="/teacher">
                    <Button type="button" variant="secondary" className="text-xs h-9 px-3">
                      <GraduationCap className="w-3.5 h-3.5 mr-1.5" />
                      Open Teacher View
                    </Button>
                  </Link>
                )}
                <Button
                  type="button"
                  variant={isTeacher ? "secondary" : "primary"}
                  loading={saving}
                  disabled={saving}
                  onClick={() => handleSaveTeachingMode(!isTeacher)}
                  className="text-xs h-9 px-3.5"
                >
                  {isTeacher ? "Disable Teaching Mode" : "I Also Teach Classes"}
                </Button>
              </div>
            </div>
          )}

          {isTeacher && !loading && (
            <div className="pt-4 border-t border-[#E4E1DA] grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-[11px] font-medium text-[#5F6670] mb-1">
                  Display Name as Teacher
                </label>
                <Input
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="Your name on classes & timetable"
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5F6670] mb-1">
                  Contact Phone (Optional)
                </label>
                <div className="flex gap-2">
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0771234567"
                    className="h-9 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    loading={saving}
                    disabled={saving || !teacherName.trim()}
                    onClick={() => handleSaveTeachingMode(true)}
                    className="text-xs h-9 px-4 shrink-0"
                  >
                    Save
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Security & Quick Links Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Change Password Card */}
          <Card className="p-5 border border-[#E4E1DA] bg-white lg:col-span-7">
            <div className="flex items-center gap-2 mb-1">
              <KeyRound className="w-4 h-4 text-[#1F5C4D]" strokeWidth={1.75} />
              <h3 className="font-semibold text-sm text-[#1C1F23]">Change Password</h3>
            </div>
            <p className="text-xs text-[#5F6670] mb-4">
              Update your Owner login password regularly to keep institution data secure.
            </p>
            <form onSubmit={handlePasswordChange} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-[#5F6670] mb-1">
                  Current Password
                </label>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={pwLoading}
                  className="h-9 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#5F6670] mb-1">
                    New Password (min 8 chars)
                  </label>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={pwLoading}
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5F6670] mb-1">
                    Confirm New Password
                  </label>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={pwLoading}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  loading={pwLoading}
                  disabled={pwLoading}
                  className="text-xs h-9 px-4"
                >
                  Update Password
                </Button>
              </div>
            </form>
          </Card>

          {/* Quick Institutional Shortcuts */}
          <Card className="p-5 border border-[#E4E1DA] bg-white lg:col-span-5">
            <h3 className="font-semibold text-sm text-[#1C1F23] mb-1">Quick Administration</h3>
            <p className="text-xs text-[#5F6670] mb-3">
              Jump to college &amp; staff configuration
            </p>
            <div className="divide-y divide-[#E4E1DA] text-xs">
              {[
                { label: "College Profile", sub: "Name, logo, contact & hours", href: "/owner/more/college", icon: Building2 },
                { label: "Teachers & Faculty", sub: "Manage teaching staff & logins", href: "/owner/teachers", icon: Users },
                { label: "Public Website", sub: "Hero, visibility & teachers strip", href: "/owner/more/public-site", icon: Globe },
                { label: "Grades & Subjects", sub: "Curriculum & academic structure", href: "/owner/more/academic", icon: BookOpen },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="py-2.5 flex items-center justify-between hover:bg-[#FAF9F6] px-1 rounded transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center">
                      <item.icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-medium text-[#1C1F23] group-hover:text-[#1F5C4D]">{item.label}</div>
                      <div className="text-[11px] text-[#5F6670]">{item.sub}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#5F6670] group-hover:translate-x-0.5 transition-transform" />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </OwnerShell>
  );
}
