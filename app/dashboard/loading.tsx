import React from "react";
import { Skeleton } from "@/components/ui/Skeleton";

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4">
        <Skeleton className="h-8 w-48 mx-auto rounded-[6px]" />
        <Skeleton className="h-36 w-full rounded-[6px]" />
        <Skeleton className="h-24 w-full rounded-[6px]" />
      </div>
    </div>
  );
}
