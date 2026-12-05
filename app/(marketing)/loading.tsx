import React from "react";
import { Skeleton } from "@/components/ui/Skeleton";

export default function MarketingLoading() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      {/* Hero Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <Skeleton className="h-6 w-44 rounded-[4px]" />
          <Skeleton className="h-12 w-full rounded-[6px]" />
          <Skeleton className="h-12 w-4/5 rounded-[6px]" />
          <Skeleton className="h-5 w-full rounded-[4px]" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-11 w-32 rounded-[6px]" />
            <Skeleton className="h-11 w-24 rounded-[6px]" />
          </div>
        </div>
        <div className="lg:col-span-6">
          <Skeleton className="h-80 w-full rounded-[6px]" />
        </div>
      </div>

      {/* Section Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Skeleton className="h-32 w-full rounded-[6px]" />
        <Skeleton className="h-32 w-full rounded-[6px]" />
        <Skeleton className="h-32 w-full rounded-[6px]" />
      </div>
    </div>
  );
}
