import React from "react";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function OwnerMoreLoading() {
  return (
    <OwnerShell pageTitle="Settings">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton variant="text" className="w-72 max-w-full" />
      </div>

      <div className="space-y-5">
        <Card className="p-5 space-y-4">
          <Skeleton className="h-5 w-44" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
          <Skeleton className="h-24 w-full" />
        </Card>
        <Card className="p-5 space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      </div>
    </OwnerShell>
  );
}
