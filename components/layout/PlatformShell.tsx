"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { performSignOut } from "@/lib/client-auth";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Logo } from "@/components/brand/Logo";
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  Activity,
  CreditCard,
  Layers,
  Settings,
  LogOut,
  Loader2,
  KeyRound,
  Mail,
  MessageSquare,
} from "lucide-react";

export interface PlatformShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  adminEmail?: string;
}

const navItems = [
  { label: "Overview", href: "/platform", icon: LayoutDashboard, exact: true },
  { label: "Colleges", href: "/platform/colleges", icon: Building2 },
  { label: "Subscriptions", href: "/platform/subscriptions", icon: CreditCard },
  { label: "Demos", href: "/platform/demos", icon: MessageSquare },
  { label: "Messages", href: "/platform/messages", icon: Mail },
  { label: "Plans", href: "/platform/plans", icon: Layers },
  { label: "Settings", href: "/platform/settings", icon: Settings },
  { label: "Admins", href: "/platform/admins", icon: ShieldCheck },
  { label: "Activity", href: "/platform/activity", icon: Activity },
];

const PLATFORM_COUNTS_TTL_MS = 30 * 1000;
let cachedPlatformCounts: {
  pendingBankCount: number;
  openDemoCount: number;
  openContactCount: number;
  fetchedAt: number;
} | null = null;

export function PlatformShell({
  children,
  pageTitle = "Platform Admin",
  adminEmail,
}: PlatformShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [pendingBankCount, setPendingBankCount] = useState(
    () => cachedPlatformCounts?.pendingBankCount ?? 0
  );
  const [openDemoCount, setOpenDemoCount] = useState(
    () => cachedPlatformCounts?.openDemoCount ?? 0
  );
  const [openContactCount, setOpenContactCount] = useState(
    () => cachedPlatformCounts?.openContactCount ?? 0
  );

  useEffect(() => {
    const now = Date.now();
    if (cachedPlatformCounts && now - cachedPlatformCounts.fetchedAt < PLATFORM_COUNTS_TTL_MS) {
      return;
    }
    let active = true;
    Promise.all([
      fetch("/api/platform/subscriptions").then((res) => (res.ok ? res.json() : null)),
      fetch("/api/platform/messages").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([subData, msgData]) => {
        if (!active) return;
        const nextBank = subData
          ? Array.isArray(subData.pendingRequests)
            ? subData.pendingRequests.length
            : 0
          : pendingBankCount;
        const nextDemo = msgData && typeof msgData.openDemoCount === "number" ? msgData.openDemoCount : openDemoCount;
        const nextContact =
          msgData && typeof msgData.openContactCount === "number"
            ? msgData.openContactCount
            : openContactCount;
        cachedPlatformCounts = {
          pendingBankCount: nextBank,
          openDemoCount: nextDemo,
          openContactCount: nextContact,
          fetchedAt: Date.now(),
        };
        setPendingBankCount(nextBank);
        setOpenDemoCount(nextDemo);
        setOpenContactCount(nextContact);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    function onCountsUpdate(e: Event) {
      const detail = (e as CustomEvent<{ pendingBankCount?: number }>).detail;
      if (typeof detail?.pendingBankCount === "number") {
        setPendingBankCount(detail.pendingBankCount);
        if (cachedPlatformCounts) {
          cachedPlatformCounts = {
            ...cachedPlatformCounts,
            pendingBankCount: detail.pendingBankCount,
            fetchedAt: Date.now(),
          };
        }
      }
    }
    window.addEventListener("tcm:platform-counts", onCountsUpdate);
    return () => window.removeEventListener("tcm:platform-counts", onCountsUpdate);
  }, []);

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
    <div className="min-h-screen bg-background text-text-main flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-[240px] md:shrink-0 md:flex-col bg-surface border-r border-border sticky top-0 h-screen z-30">
        <div className="px-4 py-4 border-b border-border flex items-center gap-3 min-h-[64px]">
          <Logo variant="mark" size={32} label="Platform Console" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
              Super Admin
            </div>
            <div className="font-serif font-semibold text-sm text-text-main truncate">
              Platform Console
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-sm transition-colors ${
                  active
                    ? "bg-primary-soft text-primary font-medium"
                    : "text-text-muted hover:text-text-main hover:bg-background"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                <span className="flex-1">{item.label}</span>
                {item.href === "/platform/subscriptions" && pendingBankCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-warning-text text-surface text-[10px] font-semibold tabular-nums">
                    {pendingBankCount}
                  </span>
                )}
                {item.href === "/platform/demos" && openDemoCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-semibold tabular-nums">
                    {openDemoCount}
                  </span>
                )}
                {item.href === "/platform/messages" && openContactCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-semibold tabular-nums">
                    {openContactCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border space-y-1">
          {adminEmail && (
            <div className="px-2.5 py-1 text-[11px] text-text-muted truncate">
              {adminEmail}
            </div>
          )}
          <Link
            href="/reset-password"
            className="flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-text-muted hover:text-text-main hover:bg-background transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="font-medium">Reset Password</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-text-muted hover:text-danger-text hover:bg-danger-bg/50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 text-danger-text animate-spin" strokeWidth={1.75} />
            ) : (
              <LogOut className="w-4 h-4 text-danger-text" strokeWidth={1.75} />
            )}
            <span className="font-medium">{signingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen pb-16 md:pb-0">
        {/* Responsive Top Bar (matches OwnerShell & TeacherShell) */}
        <header className="sticky top-0 z-40 bg-surface border-b border-border px-4 md:px-6 lg:px-8 py-2.5 flex items-center justify-between min-h-[56px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Logo variant="mark" size={24} className="md:hidden" label="Platform Console" />
            <span className="font-serif font-semibold text-base md:text-xl text-text-main truncate">
              {pageTitle}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[6px] text-danger-text hover:bg-danger-bg/50 transition-colors"
              aria-label="Sign Out"
            >
              {signingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-border flex justify-around py-1.5 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium shrink-0 ${
                active ? "text-primary" : "text-text-muted"
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
