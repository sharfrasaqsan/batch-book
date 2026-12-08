"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Toast } from "@/components/ui/Toast";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Logo } from "@/components/brand/Logo";
import {
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Calendar,
  CreditCard,
  Users,
  CheckCircle2,
  Lock,
  Mail,
  Info,
  Sparkles,
  Building2,
} from "lucide-react";

interface TenantBranding {
  isSubdomain: boolean;
  isRootDomain: boolean;
  college: {
    name: string;
    slug: string;
    logoUrl: string | null;
  } | null;
}

function LoginForm({ branding }: { branding: TenantBranding | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<"idle" | "verifying" | "redirecting">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Forgot password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    setLoadingStatus("verifying");

    try {
      const supabase = createBrowserSupabaseClient();
      // 1. Sign in with Supabase Auth (SSR cookies set automatically)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        throw signInError;
      }

      // 2. Resolve destination (super_admin -> /platform, 1 membership -> /owner|/teacher + cookie, >1 -> /choose-college)
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      let data: any = null;
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {
          error: `Server returned HTTP ${response.status}. Please check environment variables.`,
        };
      }

      if (!response.ok) {
        await supabase.auth.signOut();
        throw new Error(data?.error || `Unable to establish server session (HTTP ${response.status}).`);
      }

      // 3. Determine redirect
      let targetUrl: string = data.redirectTo || "/choose-college";
      if (fromParam && data.role) {
        if (fromParam.startsWith("/owner") && data.role === "owner") {
          targetUrl = fromParam;
        } else if (fromParam.startsWith("/teacher") && data.role === "teacher") {
          targetUrl = fromParam;
        }
      }

      // 4. Update status and initiate seamless client transition
      setLoadingStatus("redirecting");
      router.replace(targetUrl);

      // Safety fallback: if client router hasn't left /login within 800ms, force browser navigation
      redirectTimerRef.current = setTimeout(() => {
        if (window.location.pathname === "/login") {
          window.location.replace(targetUrl);
        }
      }, 800);

      return;
    } catch (err: any) {
      setLoading(false);
      setLoadingStatus("idle");
      console.error("Login error:", err);
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("invalid login credentials")) {
        setErrorMessage("The email address or password you entered is incorrect.");
      } else if (msg.includes("too many") || err?.status === 429) {
        setErrorMessage("Too many unsuccessful attempts. Please wait a few moments before trying again.");
      } else {
        setErrorMessage(err?.message || "An error occurred during sign-in. Please try again.");
      }
    }
  }

  async function handleSendReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError("");
    setResetMessage("");

    if (!resetEmail.trim()) {
      setResetError("Please enter your email address.");
      return;
    }

    setResetLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo,
      });
      if (error) throw error;
      setResetMessage(`If an account exists for ${resetEmail.trim()}, a password reset link has been sent. Check your inbox.`);
      setResetEmail("");
    } catch (err: any) {
      console.error("Password reset error:", err);
      if (err?.status === 429) {
        setResetError("Too many reset requests. Please wait a few minutes before trying again.");
      } else {
        setResetError(err?.message || "Failed to send password reset email. Please try again.");
      }
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[420px] mx-auto flex flex-col gap-5 py-4">
      {/* Mobile Branding Header (visible only on small screens) */}
      <div className="lg:hidden flex flex-col items-center text-center pb-2">
        <Logo variant="lockup" size="md" className="mb-2" />
        <h1 className="text-2xl font-serif font-bold text-text-main tracking-tight mt-1">
          Sign In
        </h1>
        <p className="text-xs text-text-muted mt-1">
          Owner and faculty administrative portal
        </p>
      </div>

      {/* Desktop Header */}
      <div className="hidden lg:block">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary-soft text-primary mb-2 border border-primary/15">
          <Sparkles className="w-3 h-3" />
          <span>
            {branding?.isSubdomain && branding.college
              ? `${branding.college.name} · Institutional Portal`
              : "Institutional Portal"}
          </span>
        </span>
        <h1 className="text-3xl font-serif font-bold text-text-main tracking-tight">
          Welcome Back
        </h1>
        <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
          {branding?.isRootDomain && !branding.isSubdomain
            ? "Platform Super Admin sign-in. College owners & teachers should sign in via their college's subdomain URL."
            : "Please enter your credentials to access your administrative dashboard."}
        </p>
      </div>

      {/* Role Detection Pill Indicator */}
      <div className="p-2.5 bg-background border border-border rounded-[8px] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-text-main flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-primary inline-block animate-pulse"></span>
            {branding?.isRootDomain && !branding.isSubdomain ? "Root Portal:" : "Unified Access:"}
          </span>
          <span className="text-text-muted text-[11px]">
            {branding?.isRootDomain && !branding.isSubdomain
              ? "Platform Super Admin"
              : "Owner & Teacher"}
          </span>
        </div>
        <span className="text-[10.5px] font-medium text-primary bg-white px-2 py-0.5 rounded border border-border">
          Auto-Detected Role
        </span>
      </div>

      {/* Error notification */}
      {errorMessage && <Toast message={errorMessage} variant="danger" />}

      {/* Main Login Card */}
      <Card className="p-6 sm:p-7 shadow-xs border border-border bg-white rounded-[10px]">
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <Field id="login-email" label="Institutional Email" required>
            <div className="relative">
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="e.g. admin@college.lk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="pl-9"
              />
              <Mail className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </Field>

          <Field id="login-password" label="Password" required>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                className="pl-9 pr-10"
              />
              <Lock className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main p-1 rounded transition-colors"
                title={showPassword ? "Hide password" : "Show password"}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-text-muted">
              Role assigned via college registry
            </span>
            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setResetError("");
                setResetMessage("");
                setForgotOpen(true);
              }}
              className="text-xs font-medium text-primary hover:underline min-h-[36px] flex items-center cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={loading}
            className="h-11 text-sm font-semibold tracking-wide shadow-xs mt-1"
          >
            {loadingStatus === "redirecting"
              ? "Opening dashboard..."
              : loadingStatus === "verifying"
              ? "Verifying credentials..."
              : "Sign In to Portal"}
          </Button>
        </form>
      </Card>

      {/* Public Visitor Notice */}
      <div className="p-3.5 bg-background border border-border rounded-[8px] flex items-start gap-2.5 text-xs text-text-muted">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <div className="flex-1 leading-relaxed">
          <span className="font-semibold text-text-main block">
            Student or Parent visitor?
          </span>
          <span>
            Logins are not required for students or parents. You can browse published class schedules and fee structures on the public website.
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-3 font-semibold text-primary">
            <Link href="/timetable" className="hover:underline flex items-center gap-1">
              <span>View Timetable</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
            <span className="text-border">•</span>
            <Link href="/classes" className="hover:underline flex items-center gap-1">
              <span>Classes &amp; Fees</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Forgot Password Sheet */}
      <BottomSheet
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        description="Enter your registered email address to receive secure password recovery instructions."
      >
        <form onSubmit={handleSendReset} className="flex flex-col gap-4 py-2">
          {resetMessage && <Toast message={resetMessage} variant="success" />}
          {resetError && <Toast message={resetError} variant="danger" />}

          <Field id="reset-email" label="Account Email Address" required>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              placeholder="name@college.lk"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              disabled={resetLoading}
            />
          </Field>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={resetLoading}
            disabled={resetLoading}
          >
            Send Reset Link
          </Button>

          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={() => setForgotOpen(false)}
            disabled={resetLoading}
          >
            Close
          </Button>
        </form>
      </BottomSheet>
    </div>
  );
}

export default function LoginPage() {
  const currentYear = new Date().getFullYear();
  const [branding, setBranding] = useState<TenantBranding | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/public/tenant-branding")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setBranding(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-background text-text-main selection:bg-primary selection:text-white">
      {/* LEFT PANEL: Rich Institutional Brand Showcase (Desktop only) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 bg-primary text-on-primary p-10 xl:p-14 flex-col justify-between relative overflow-hidden border-r border-border shadow-xl">
        {/* Decorative background orbs & mesh */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-accent/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-black/25 rounded-full blur-3xl pointer-events-none" />

        {/* Top Branding & Return Link */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 group min-w-0"
            title="Return to public college website"
          >
            {branding?.isSubdomain && branding.college ? (
              <>
                {branding.college.logoUrl ? (
                  <img
                    src={branding.college.logoUrl}
                    alt={branding.college.name}
                    className="w-8 h-8 rounded-[6px] object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-[6px] bg-white/15 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-white" />
                  </div>
                )}
                <span className="font-serif font-semibold text-lg text-white truncate">
                  {branding.college.name}
                </span>
              </>
            ) : (
              <Logo variant="lockup" size="md" color="white" />
            )}
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1.5 rounded-full transition-all text-[11.5px] font-medium shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{branding?.isSubdomain ? "College Site" : "Public Site"}</span>
          </Link>
        </div>

        {/* Center Institutional Features Showcase */}
        <div className="relative z-10 my-auto py-10 flex flex-col gap-6 max-w-lg">
          <div>
            <span className="text-white/90 text-xs font-semibold uppercase tracking-wider block mb-2">
              Integrated Campus Administration
            </span>
            <h2 className="text-3xl xl:text-4xl font-serif font-bold leading-tight text-white tracking-tight">
              Empowering Academic Excellence &amp; Operations.
            </h2>
            <p className="text-xs xl:text-sm text-white/80 mt-3 leading-relaxed">
              A comprehensive institutional platform engineered for college leadership, administrative staff, and faculty educators.
            </p>
          </div>

          {/* Three Feature Highlights */}
          <div className="flex flex-col gap-3.5 mt-2">
            <div className="p-3.5 rounded-[10px] bg-white/10 border border-white/15 backdrop-blur-xs flex items-start gap-3.5 hover:bg-white/15 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-white/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-white">
                  Conflict-Free Master Timetable
                </h4>
                <p className="text-[11px] text-white/75 mt-0.5 leading-normal">
                  Multi-room clash enforcement, faculty allocation, and non-repeating extra session scheduling.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[10px] bg-white/10 border border-white/15 backdrop-blur-xs flex items-start gap-3.5 hover:bg-white/15 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-white/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-white">
                  Fee Tracking &amp; Faculty Payroll
                </h4>
                <p className="text-[11px] text-white/75 mt-0.5 leading-normal">
                  Real-time student collection receipts, admission fee tracking, and automated teacher revenue shares.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[10px] bg-white/10 border border-white/15 backdrop-blur-xs flex items-start gap-3.5 hover:bg-white/15 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-white/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-white">
                  Scoped Faculty Portals
                </h4>
                <p className="text-[11px] text-white/75 mt-0.5 leading-normal">
                  Role-isolated teacher dashboards for student attendance marking and monthly held session progress.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Trust & Security Indicator */}
        <div className="relative z-10 pt-6 border-t border-white/15 flex items-center justify-between text-[11px] text-white/80">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-accent" />
            <span>256-Bit SSL Encrypted Session</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block animate-ping"></span>
            <span className="font-medium text-white">Active Academic Year</span>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Focused Authentication Form */}
      <div className="col-span-12 lg:col-span-7 xl:col-span-7 flex flex-col justify-between p-4 sm:p-8 lg:p-12 xl:p-16 min-h-screen relative">
        {/* Top Bar with Return link (mobile) and ThemeToggle */}
        <div className="w-full flex items-center justify-between mb-4">
          <Link
            href="/"
            className="lg:hidden inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-main transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Home</span>
          </Link>
          <div className="hidden lg:block"></div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>

        {/* Center Form Section */}
        <div className="my-auto">
          <Suspense
            fallback={
              <div className="w-full max-w-[420px] mx-auto p-4 flex flex-col gap-4">
                <Skeleton variant="rectangular" height={40} />
                <Skeleton variant="rectangular" height={240} />
              </div>
            }
          >
            <LoginForm branding={branding} />
          </Suspense>
        </div>

        {/* Footer */}
        <div className="pt-6 border-t border-border text-center text-[11px] text-text-muted flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Tutorial College Manager &copy; {currentYear}. All rights reserved.
          </span>
          <span className="text-[10.5px]">
            Authorized Staff &amp; Faculty Access Only
          </span>
        </div>
      </div>
    </div>
  );
}
