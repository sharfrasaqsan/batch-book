"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { performSignOut } from "@/lib/client-auth";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  Building2,
  ShieldCheck,
  Activity,
  LogOut,
  Loader2,
  KeyRound,
} from "lucide-react";

export interface PlatformShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  adminEmail?: string;
}

const navItems = [
  { label: "Colleges", href: "/platform", icon: Building2, exact: true },
  { label: "Admins", href: "/platform/admins", icon: ShieldCheck },
  { label: "Activity", href: "/platform/activity", icon: Activity },
];

export function PlatformShell({
  children,
  pageTitle = "Platform Admin",
  adminEmail,
}: PlatformShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await performSignOut(router);
    } catch {
      window.location.replace("/login");
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-[#0B0E11] text-[#1C1F23] dark:text-[#F0F2F5] flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-[#13171B] border-r border-[#E5E2DC] dark:border-[#222830] z-30">
        <div className="px-5 py-5 border-b border-[#E5E2DC] dark:border-[#222830] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1F5C4D] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#1F5C4D] dark:text-[#56B89D]">
              Super Admin
            </div>
            <div className="font-serif font-bold text-base truncate">
              Platform Console
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href || pathname.startsWith("/platform/colleges")
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#E6F0EC] text-[#1F5C4D] dark:bg-[#1F5C4D]/20 dark:text-[#7CD4B9]"
                    : "text-[#5F6670] dark:text-[#9CA3AF] hover:bg-[#F3F1EC] dark:hover:bg-[#1C2127]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E5E2DC] dark:border-[#222830] space-y-2">
          {adminEmail && (
            <div className="px-3 py-1.5 text-xs text-[#5F6670] dark:text-[#9CA3AF] truncate">
              {adminEmail}
            </div>
          )}
          <div className="flex items-center justify-between px-2">
            <Link
              href="/reset-password"
              className="inline-flex items-center gap-1.5 text-xs text-[#5F6670] hover:text-[#1F5C4D]"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Password</span>
            </Link>
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-16 md:pb-0">
        <header className="md:hidden sticky top-0 z-20 bg-white/95 dark:bg-[#13171B]/95 backdrop-blur border-b border-[#E5E2DC] dark:border-[#222830] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1F5C4D] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="font-serif font-bold text-base">{pageTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="p-2 rounded-lg text-red-600 hover:bg-red-50"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#13171B] border-t border-[#E5E2DC] dark:border-[#222830] flex justify-around py-2">
        {navItems.map((item) => {
          const active = item.exact
            ? pathname === item.href || pathname.startsWith("/platform/colleges")
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 px-3 py-1 text-xs font-medium ${
                active
                  ? "text-[#1F5C4D] dark:text-[#7CD4B9]"
                  : "text-[#5F6670] dark:text-[#9CA3AF]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
