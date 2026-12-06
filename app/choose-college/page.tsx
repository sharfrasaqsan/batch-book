"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, ChevronRight, LogOut, ShieldCheck, GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Logo } from "@/components/brand/Logo";
import { performSignOut } from "@/lib/client-auth";

interface MembershipItem {
  collegeId: string;
  role: "owner" | "teacher";
  collegeName: string;
  collegeLogoPath: string | null;
}

export default function ChooseCollegePage() {
  const router = useRouter();
  const [memberships, setMemberships] = useState<MembershipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const data = await res.json();
        setMemberships(data.memberships || []);
      } catch {
        setError("Failed to load your college memberships.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  async function handleSelect(item: MembershipItem) {
    setError("");
    setSwitchingId(`${item.collegeId}:${item.role}`);
    try {
      const res = await fetch("/api/auth/switch-college", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collegeId: item.collegeId, role: item.role }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to open college.");
      }
      window.location.replace(data.redirectTo || (item.role === "owner" ? "/owner" : "/teacher"));
    } catch (err: any) {
      setError(err?.message || "Unable to switch college.");
      setSwitchingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-4">
      <div className="w-full max-w-lg flex flex-col gap-4">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo variant="lockup" size="sm" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-[#1C1F23]">
            Choose a College
          </h1>
          <p className="text-sm text-[#5F6670] mt-1">
            Select which tutorial college workspace you want to open.
          </p>
        </div>

        {error && (
          <Card className="p-3 bg-red-50 border-red-200 text-red-700 text-sm">
            {error}
          </Card>
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : memberships.length === 0 ? (
          <Card className="p-6 text-center text-sm text-[#5F6670]">
            No active college memberships found.
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {memberships.map((m) => {
              const key = `${m.collegeId}:${m.role}`;
              const isSelecting = switchingId === key;
              return (
                <Card
                  key={key}
                  className="p-4 flex items-center justify-between gap-4 hover:border-[#1F5C4D] transition-colors cursor-pointer"
                  onClick={() => !switchingId && handleSelect(m)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1C1F23] truncate">
                        {m.collegeName || "College"}
                      </div>
                      <div className="inline-flex items-center gap-1 text-xs text-[#5F6670] capitalize mt-0.5">
                        {m.role === "owner" ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#1F5C4D]" />
                        ) : (
                          <GraduationCap className="w-3.5 h-3.5 text-[#1F5C4D]" />
                        )}
                        <span>{m.role}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={Boolean(switchingId)}
                  >
                    {isSelecting ? "Opening..." : "Open"}
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="quiet"
            onClick={() => performSignOut(router)}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
