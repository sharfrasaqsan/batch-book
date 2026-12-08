"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/brand/Logo";
import { Lock, CheckCircle2 } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [checking, setChecking] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();

    async function initFromUrl() {
      try {
        if (typeof window === "undefined") return;
        const hash = window.location.hash;
        const search = new URLSearchParams(window.location.search);

        if (search.get("error") || hash.includes("error=")) {
          setError(
            "This password link is invalid or has expired. Please request a new reset or invite email."
          );
          return;
        }

        const code = search.get("code");
        if (code) {
          const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchErr) {
            setError(
              "This password link is invalid or has expired. Please request a new reset email."
            );
            return;
          }
          setSessionReady(true);
          return;
        }

        if (hash.includes("access_token=")) {
          const params = new URLSearchParams(hash.replace(/^#/, ""));
          const accessToken = params.get("access_token");
          const refreshToken = params.get("refresh_token");
          if (accessToken && refreshToken) {
            const { error: sessErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (sessErr) {
              setError(
                "This password link is invalid or has expired. Please request a new reset email."
              );
              return;
            }
            setSessionReady(true);
            return;
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setSessionReady(true);
          return;
        }

        setError(
          "This page requires a valid password reset or invite link from your email."
        );
      } finally {
        setChecking(false);
      }
    }

    initFromUrl();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      setDone(true);
      setTimeout(() => {
        router.replace("/login");
      }, 1500);
    } catch (err: any) {
      setError(
        err?.message ||
          "Failed to update password. Please request a fresh password reset link."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6">
        <div className="mb-5 pb-4 border-b border-border">
          <Logo variant="lockup" size="sm" />
        </div>
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-serif font-bold text-text-main">
              Set New Password
            </h1>
            <p className="text-xs text-text-muted">
              Choose a strong password for your account.
            </p>
          </div>
        </div>

        {done ? (
          <div className="p-4 rounded-xl bg-success-bg border border-success-border text-success-text text-sm flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Password updated. Redirecting to sign in...</span>
          </div>
        ) : checking ? (
          <div className="py-6 text-center text-xs text-text-muted">
            Verifying password reset link...
          </div>
        ) : !sessionReady ? (
          <div className="p-4 rounded-lg bg-danger-bg border border-danger-border text-danger-text text-sm space-y-3">
            <p>
              {error ||
                "This page requires a valid password reset or invite link from your email."}
            </p>
            <div>
              <Link
                href="/login"
                className="inline-flex items-center justify-center px-4 py-2 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover"
              >
                Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && (
              <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-danger-text text-sm">
                {error}
                <div className="mt-2">
                  <Link href="/login" className="underline font-medium">
                    Back to Sign In
                  </Link>
                </div>
              </div>
            )}
            <Field id="new-password" label="New Password" required>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
              />
            </Field>
            <Field id="confirm-password" label="Confirm Password" required>
              <Input
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                required
              />
            </Field>
            <Button type="submit" disabled={saving}>
              {saving ? "Updating..." : "Update Password"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
