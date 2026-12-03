import React from "react";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { Skeleton } from "@/components/ui/Skeleton";

export default function OwnerNotificationsLoading() {
  return (
    <OwnerShell pageTitle="Notifications" maxWidth="wide">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton variant="text" className="w-72 max-w-full" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </OwnerShell>
  );
}
