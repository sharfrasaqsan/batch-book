"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { Building2, Plus, Search, ChevronRight, Users, GraduationCap } from "lucide-react";

interface CollegeSummary {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  status: "active" | "suspended";
  createdAt: string;
  owners: Array<{ userId: string; name: string; email: string }>;
  teacherCount: number;
  studentCount: number;
}

export function PlatformCollegesClient({ adminEmail }: { adminEmail: string }) {
  const [colleges, setColleges] = useState<CollegeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [timezone, setTimezone] = useState("Asia/Colombo");
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  const loadColleges = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const url = q
        ? `/api/platform/colleges?q=${encodeURIComponent(q)}`
        : "/api/platform/colleges";
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load colleges.");
      setColleges(data.colleges || []);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load colleges.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadColleges();
  }, [loadColleges]);

  function handleNameChange(val: string) {
    setName(val);
    const autoSlug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(autoSlug);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/platform/colleges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug, timezone, ownerFullName, ownerEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create college.");
      setToast({ text: `Created "${data.college.name}" successfully.`, variant: "success" });
      setCreateOpen(false);
      setName("");
      setSlug("");
      setOwnerFullName("");
      setOwnerEmail("");
      await loadColleges(search);
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to create college.", variant: "danger" });
    } finally {
      setCreating(false);
    }
  }

  return (
    <PlatformShell pageTitle="Colleges" adminEmail={adminEmail}>
      <PageHeader
        title="Colleges"
        subtitle="Manage tenant colleges, owners, and active status."
        action={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Create College
          </Button>
        }
      />

      <div className="mb-4 flex gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5F6670] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => {
              const v = e.target.value;
              setSearch(v);
              loadColleges(v);
            }}
            placeholder="Search by college name, slug, or owner..."
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : colleges.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#5F6670]">
          No colleges found.
        </Card>
      ) : (
        <div className="grid gap-3">
          {colleges.map((c) => (
            <Link key={c.id} href={`/platform/colleges/${c.id}`}>
              <Card className="p-4 hover:border-[#1F5C4D] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#1C1F23] dark:text-[#F0F2F5]">
                        {c.name}
                      </span>
                      <span className="text-xs font-mono text-[#5F6670]">
                        /{c.slug}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          c.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#5F6670] mt-1">
                      Owners:{" "}
                      {c.owners.length > 0
                        ? c.owners.map((o) => `${o.name} (${o.email})`).join(", ")
                        : "None"}
                    </div>
                    <div className="text-[11px] text-[#5F6670] mt-0.5">
                      Created {new Date(c.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0 text-sm">
                  <div className="flex items-center gap-1.5 text-[#5F6670]">
                    <Users className="w-4 h-4" />
                    <span>{c.teacherCount} teachers</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#5F6670]">
                    <GraduationCap className="w-4 h-4" />
                    <span>{c.studentCount} students</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5F6670]" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New College"
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Field id="college-name" label="College Name" required>
            <Input
              id="college-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Royal Tutorial College"
              required
            />
          </Field>
          <Field id="college-slug" label="Slug" required>
            <Input
              id="college-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="e.g. royal-tutorial"
              required
            />
          </Field>
          <Field id="college-tz" label="Timezone" required>
            <Input
              id="college-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Colombo"
              required
            />
          </Field>
          <Field id="owner-name" label="Initial Owner Full Name" required>
            <Input
              id="owner-name"
              value={ownerFullName}
              onChange={(e) => setOwnerFullName(e.target.value)}
              placeholder="e.g. Nimal Perera"
              required
            />
          </Field>
          <Field id="owner-email" label="Initial Owner Email" required>
            <Input
              id="owner-email"
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@college.lk"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="quiet" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create College"}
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
