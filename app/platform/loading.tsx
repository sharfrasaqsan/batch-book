import React from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function PlatformLoading() {
  return (
    <PlatformShell pageTitle="Platform Admin">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton variant="text" className="w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-[6px]" />
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4 h-[104px] flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <Skeleton variant="text" className="w-20" />
                <Skeleton className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-7 w-14" />
                <Skeleton variant="text" className="w-24" />
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-9 w-full sm:w-64" />
          </div>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </Card>
      </div>
    </PlatformShell>
  );
}
