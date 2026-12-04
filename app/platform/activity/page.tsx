"use client";

import React, { useEffect, useState } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Activity } from "lucide-react";

interface ActivityEntry {
  id: string;
  collegeId: string;
  collegeName: string;
  who: string;
  action: string;
  after: Record<string, unknown> | null;
  at: string;
}

export default function PlatformActivityPage() {
  const [items, setItems] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <PlatformShell pageTitle="Platform Activity">
      <PageHeader
        title="Platform Activity"
        subtitle="Audit log of platform-level administrative actions."
      />

      {loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#5F6670]">
          No platform activity recorded yet.
        </Card>
      ) : (
        <Card className="divide-y divide-[#E5E2DC] dark:divide-[#222830]">
          {items.map((item) => (
            <div key={item.id} className="p-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center shrink-0 mt-0.5">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">
                    {item.action.replace(/^platform_/, "").replace(/_/g, " ")}{" "}
                    <span className="text-[#5F6670] font-normal">
                      — {item.collegeName}
                    </span>
                  </div>
                  {item.after && (
                    <div className="text-xs font-mono text-[#5F6670] mt-1">
                      {JSON.stringify(item.after)}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-xs text-[#5F6670] shrink-0">
                {new Date(item.at).toLocaleString()}
              </div>
            </div>
          ))}
        </Card>
      )}
    </PlatformShell>
  );
}
