"use client";

import React, { useEffect, useState, useCallback } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { formatLKR } from "@/lib/money";
import { Plus, Edit2 } from "lucide-react";

interface PlanRow {
  id: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  priceOneTime: number | null;
  oneTimeTermMonths: number | null;
  maxStudents: number | null;
  active: boolean;
  sort: number;
}

export default function PlatformPlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const [name, setName] = useState("");
  const [priceMonthly, setPriceMonthly] = useState("");
  const [priceYearly, setPriceYearly] = useState("");
  const [priceOneTime, setPriceOneTime] = useState("");
  const [oneTimeTermMonths, setOneTimeTermMonths] = useState("");
  const [maxStudents, setMaxStudents] = useState("");
  const [sort, setSort] = useState("0");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/platform/plans");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load plans.");
      setPlans(data.plans || []);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load plans.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  function openCreate() {
    setEditingPlan(null);
    setName("");
    setPriceMonthly("");
    setPriceYearly("");
    setPriceOneTime("");
    setOneTimeTermMonths("");
    setMaxStudents("");
    setSort(String(plans.length + 1));
    setSheetOpen(true);
  }

  function openEdit(plan: PlanRow) {
    setEditingPlan(plan);
    setName(plan.name);
    setPriceMonthly(String(plan.priceMonthly));
    setPriceYearly(String(plan.priceYearly));
    setPriceOneTime(plan.priceOneTime !== null && plan.priceOneTime !== undefined ? String(plan.priceOneTime) : "");
    setOneTimeTermMonths(
      plan.oneTimeTermMonths !== null && plan.oneTimeTermMonths !== undefined
        ? String(plan.oneTimeTermMonths)
        : ""
    );
    setMaxStudents(plan.maxStudents !== null ? String(plan.maxStudents) : "");
    setSort(String(plan.sort));
    setSheetOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        priceMonthly: Number(priceMonthly),
        priceYearly: Number(priceYearly),
        priceOneTime: priceOneTime.trim() ? Number(priceOneTime) : null,
        oneTimeTermMonths: oneTimeTermMonths.trim() ? Number(oneTimeTermMonths) : null,
        maxStudents: maxStudents.trim() ? Number(maxStudents) : null,
        sort: Number(sort) || 0,
      };
      const url = editingPlan ? `/api/platform/plans/${editingPlan.id}` : "/api/platform/plans";
      const method = editingPlan ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save plan.");
      setToast({
        text: editingPlan ? "Plan updated (existing college prices unchanged)." : "Plan created.",
        variant: "success",
      });
      setSheetOpen(false);
      await loadPlans();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to save plan.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(plan: PlanRow) {
    try {
      const res = await fetch(`/api/platform/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !plan.active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update plan.");
      setToast({
        text: plan.active ? `"${plan.name}" deactivated.` : `"${plan.name}" activated.`,
        variant: "success",
      });
      await loadPlans();
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to update plan.", variant: "danger" });
    }
  }

  return (
    <PlatformShell pageTitle="Plans">
      <PageHeader
        title="Subscription Plans"
        subtitle="Create and manage plans. Editing a plan never changes existing college prices."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Plan
          </Button>
        }
      />

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full rounded-[6px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
        </div>
      ) : (
        <div className="grid gap-3">
          {plans.map((p) => (
            <Card key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text-main">{p.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      p.active ? "bg-primary-soft text-primary" : "bg-danger-bg text-danger-text"
                    }`}
                  >
                    {p.active ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="text-xs text-text-muted mt-1 tabular-nums">
                  Monthly: {formatLKR(p.priceMonthly)} &bull; Yearly: {formatLKR(p.priceYearly)} &bull;{" "}
                  One-time:{" "}
                  {p.priceOneTime !== null
                    ? `${formatLKR(p.priceOneTime)} (${
                        p.oneTimeTermMonths !== null ? `${p.oneTimeTermMonths} mo` : "Lifetime"
                      })`
                    : "Not offered"}{" "}
                  &bull; Max Students: {p.maxStudents !== null ? p.maxStudents : "Unlimited"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => openEdit(p)}>
                  <Edit2 className="w-3.5 h-3.5 mr-1" />
                  Edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="quiet"
                  onClick={() => handleToggleActive(p)}
                >
                  {p.active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => !saving && setSheetOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create Plan"}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <Field id="plan-name" label="Plan Name" required>
            <Input
              id="plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Growth"
              required
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="plan-one-time" label="One-time Price (LKR, blank = not offered)">
              <Input
                id="plan-one-time"
                type="number"
                min="0"
                step="0.01"
                value={priceOneTime}
                onChange={(e) => setPriceOneTime(e.target.value)}
                placeholder="Not offered"
              />
            </Field>
            <Field id="plan-one-time-term" label="One-time Term Months (blank = lifetime)">
              <Input
                id="plan-one-time-term"
                type="number"
                min="1"
                value={oneTimeTermMonths}
                onChange={(e) => setOneTimeTermMonths(e.target.value)}
                placeholder="Lifetime"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="plan-monthly" label="Monthly Price (LKR)" required>
              <Input
                id="plan-monthly"
                type="number"
                min="0"
                step="0.01"
                value={priceMonthly}
                onChange={(e) => setPriceMonthly(e.target.value)}
                required
              />
            </Field>
            <Field id="plan-yearly" label="Yearly Price (LKR)" required>
              <Input
                id="plan-yearly"
                type="number"
                min="0"
                step="0.01"
                value={priceYearly}
                onChange={(e) => setPriceYearly(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="plan-one-time" label="One-time Price (LKR, blank = not offered)">
              <Input
                id="plan-one-time"
                type="number"
                min="0"
                step="0.01"
                value={priceOneTime}
                onChange={(e) => setPriceOneTime(e.target.value)}
                placeholder="Not offered"
              />
            </Field>
            <Field id="plan-one-time-term" label="One-time Term Months (blank = lifetime)">
              <Input
                id="plan-one-time-term"
                type="number"
                min="1"
                value={oneTimeTermMonths}
                onChange={(e) => setOneTimeTermMonths(e.target.value)}
                placeholder="Lifetime"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="plan-max" label="Max Students (blank = unlimited)">
              <Input
                id="plan-max"
                type="number"
                min="1"
                value={maxStudents}
                onChange={(e) => setMaxStudents(e.target.value)}
                placeholder="Unlimited"
              />
            </Field>
            <Field id="plan-sort" label="Sort Order">
              <Input
                id="plan-sort"
                type="number"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Plan"}
            </Button>
          </div>
        </form>
      </BottomSheet>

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
