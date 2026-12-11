import React from "react";
import { TeacherShell } from "@/components/layout/TeacherShell";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export default function TeacherLoading() {
  return (
    <TeacherShell pageTitle="Teacher Portal">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton variant="text" className="w-64 max-w-full" />
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-4 h-[96px] flex flex-col justify-between">
              <Skeleton variant="text" className="w-20" />
              <Skeleton className="h-7 w-16" />
            </Card>
          ))}
        </div>

        <Card className="p-5 space-y-3">
          <Skeleton className="h-5 w-40" />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </Card>
      </div>
    </TeacherShell>
  );
}
