"use client";

import React, { useEffect, useState } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Pagination } from "@/components/ui/Pagination";
import { Activity } from "lucide-react";

interface ActivityEntry {
  id: string;
  collegeId: string;
  collegeName: string;
  who: string;
  whoLabel?: string;
  action: string;
  after: Record<string, unknown> | null;
  at: string;
}

function formatActionLabel(action: string): string {
  if (action === "cron_daily_run") return "Daily Cron Run";
  return action
    .replace(/^platform_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export default function PlatformActivityPage() {
  const [items, setItems] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [collegeFilter, setCollegeFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/platform/activity");
        const data = await res.json();
        setItems(data.activity || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const collegeOptions = Array.from(new Set(items.map((i) => i.collegeName))).sort();
  const actionOptions = Array.from(new Set(items.map((i) => i.action))).sort();

  const filteredItems = items.filter((item) => {
    if (collegeFilter !== "all" && item.collegeName !== collegeFilter) return false;
    if (actionFilter !== "all" && item.action !== actionFilter) return false;
    return true;
  });

  return (
    <PlatformShell pageTitle="Platform Activity">
      <PageHeader
        title="Platform Activity"
        subtitle="Audit log of platform-level administrative and system actions."
      />

      {!loading && items.length > 0 && (
        <div className="mb-4 flex flex-col sm:flex-row gap-2">
          <select
            aria-label="Filter by college"
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
            className="h-9 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-[#1C1F23] px-3 text-sm"
          >
            <option value="all">All Colleges</option>
            {collegeOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-9 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-[#1C1F23] px-3 text-sm"
          >
            <option value="all">All Actions</option>
            {actionOptions.map((a) => (
              <option key={a} value={a}>
                {formatActionLabel(a)}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-16 w-full rounded-[6px]" />
          <Skeleton className="h-16 w-full rounded-[6px]" />
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#5F6670]">
          No platform activity recorded yet.
        </Card>
      ) : (
        <>
          <Card className="divide-y divide-[#E4E1DA]">
            {filteredItems
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map((item) => {
            const entries = item.after
              ? Object.entries(item.after).filter(([, v]) => v !== null && v !== undefined && v !== "")
              : [];
            return (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-[6px] bg-[#E6F0EC] border border-[#C2DDD4] text-[#1F5C4D] flex items-center justify-center shrink-0 mt-0.5">
                    <Activity className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-[#1C1F23]">
                      {formatActionLabel(item.action)}{" "}
                      <span className="text-[#5F6670] font-normal">
                        — {item.collegeName}
                      </span>
                    </div>
                    <div className="text-xs text-[#5F6670] mt-0.5">
                      By {item.whoLabel || item.who}
                    </div>
                    {entries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {entries.map(([k, v]) => (
                          <span
                            key={k}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#F5F4F0] text-[11px] text-[#1C1F23]"
                          >
                            <span className="text-[#5F6670]">{k}:</span>
                            <span className="font-mono">{formatValue(v)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-xs text-[#5F6670] shrink-0">
                  {new Date(item.at).toLocaleString()}
                </div>
              </div>
            );
          })}
          </Card>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredItems.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            pageSizeOptions={[25, 50, 100]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            itemLabel="events"
            hideOnSinglePage
          />
        </>
      )}
    </PlatformShell>
  );
}
