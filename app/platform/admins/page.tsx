"use client";

import React, { useEffect, useState, useCallback } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { ShieldCheck, UserPlus, Trash2 } from "lucide-react";

interface SuperAdminRow {
  userId: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export default function PlatformAdminsPage() {
  const [admins, setAdmins] = useState<SuperAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/platform/admins");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admins.");
      setAdmins(data.admins || []);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load admins.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch("/api/platform/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName: fullName || "Platform Admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add super admin.");
      setToast({ text: "Super admin added.", variant: "success" });
      setEmail("");
      setFullName("");
      await loadAdmins();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to add super admin.", variant: "danger" });
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(userId: string) {
    try {
      const res = await fetch(`/api/platform/admins?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove admin.");
      setToast({ text: "Super admin removed.", variant: "success" });
      await loadAdmins();
    } catch (err: any) {
      setToast({ text: err?.message || "Cannot remove admin.", variant: "danger" });
    }
  }

  return (
    <PlatformShell pageTitle="Super Admins">
      <PageHeader
        title="Super Admins"
        subtitle="Manage platform-level administrators. The last super admin cannot be removed."
      />

      <div className="grid gap-6">
        <Card className="p-5">
          <h2 className="font-serif font-bold text-base mb-3">Add Super Admin</h2>
          <form onSubmit={handleAdd} className="grid sm:grid-cols-3 gap-3 items-end">
            <Field id="admin-name" label="Full Name">
              <Input
                id="admin-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Platform Admin"
              />
            </Field>
            <Field id="admin-email" label="Email" required>
              <Input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@platform.lk"
                required
              />
            </Field>
            <Button type="submit" disabled={adding}>
              <UserPlus className="w-4 h-4 mr-1.5" />
              {adding ? "Adding..." : "Add Super Admin"}
            </Button>
          </form>
        </Card>

        {loading ? (
          <Skeleton className="h-32 w-full rounded-[6px]" />
        ) : (
          <Card className="divide-y divide-border">
            {admins.map((a) => (
              <div key={a.userId} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[6px] bg-primary-soft border border-primary/30 text-primary flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="font-medium text-sm text-text-main">{a.fullName}</div>
                    <div className="text-xs text-text-muted">{a.email}</div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  disabled={admins.length <= 1}
                  onClick={() => handleRemove(a.userId)}
                  title={admins.length <= 1 ? "Cannot remove the last super admin" : "Remove"}
                >
                  <Trash2 className="w-4 h-4 text-danger-text" />
                </Button>
              </div>
            ))}
          </Card>
        )}
      </div>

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
