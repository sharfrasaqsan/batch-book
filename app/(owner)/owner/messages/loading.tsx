import React from "react";
import { OwnerShell } from "@/components/layout/OwnerShell";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function OwnerMessagesLoading() {
  return (
    <OwnerShell pageTitle="Contact Messages" maxWidth="wide">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton variant="text" className="w-80 max-w-full" />
      </div>

      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="p-5 space-y-3">
            <div className="flex justify-between items-start">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-16 w-full" />
            <div className="flex justify-between items-center pt-2">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-24" />
            </div>
          </Card>
        ))}
      </div>
    </OwnerShell>
  );
}
