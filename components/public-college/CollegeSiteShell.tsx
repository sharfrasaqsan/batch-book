import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, Calendar, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { getSiteConfig } from "@/content/site";
import { buildRootAppUrl } from "@/lib/tenant-domain";
import { LogoThemeExtractor } from "@/components/public-college/LogoThemeExtractor";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { PublicCollegeData } from "@/lib/public-college";

export type CollegeSiteTab = "home" | "timetable" | "classes" | "teachers" | "contact";

const NAV_ITEMS: Array<{ id: CollegeSiteTab; label: string; href: string }> = [
  { id: "home", label: "Home", href: "/" },
  { id: "timetable", label: "Timetable", href: "/timetable" },
  { id: "classes", label: "Classes", href: "/classes" },
  { id: "teachers", label: "Faculty", href: "/teachers" },
  { id: "contact", label: "Contact", href: "/contact" },
];

export function CollegeSiteShell({
  college,
  activeTab,
  children,
}: {
  college: PublicCollegeData;
  activeTab: CollegeSiteTab;
  children: React.ReactNode;
}) {
  const { productName } = getSiteConfig();
  const staffPortalUrl = "/login";
  const rootSiteUrl = buildRootAppUrl("/");

  return (
    <div
      className="college-site-theme min-h-screen flex flex-col"
      style={college.theme.cssVars as React.CSSProperties}
    >
      <LogoThemeExtractor
        logoUrl={college.logoUrl}
        enabled={college.theme.source === "default"}
      />
      {/* Modern Top Navigation */}
      <header className="sticky top-0 z-30 bg-[var(--cs-surface)]/92 backdrop-blur-md border-b border-[var(--cs-border)] shadow-xs">
        {(college.phone || college.email || college.activeYearLabel) && (
          <div className="hidden sm:block border-b border-[var(--cs-border)] bg-[var(--cs-bg)] text-[11px] text-[var(--cs-muted)]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 truncate">
                {college.activeYearLabel && (
                  <span className="font-medium text-[var(--cs-brand)]">
                    Academic Year {college.activeYearLabel}
                  </span>
                )}
                {college.address && <span className="truncate">{college.address}</span>}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                {college.phone && (
                  <a href={`tel:${college.phone}`} className="hover:text-[var(--cs-brand)] tabular-nums">
                    {college.phone}
                  </a>
                )}
                {college.email && (
                  <a href={`mailto:${college.email}`} className="hover:text-[var(--cs-brand)]">
                    {college.email}
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            {college.logoUrl ? (
              <img
                src={college.logoUrl}
                alt={college.name}
                className="w-10 h-10 object-contain rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] p-0.5 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl cs-avatar flex items-center justify-center shrink-0">
                <Logo variant="mark" size={22} color="white" label={college.name} />
              </div>
            )}
            <div className="min-w-0">
              <span className="block font-serif font-semibold text-base sm:text-lg text-[var(--cs-ink)] truncate group-hover:text-[var(--cs-brand)] transition-colors">
                {college.name}
              </span>
              {college.activeYearLabel && (
                <span className="hidden sm:block text-[11px] font-medium text-[var(--cs-brand)] leading-none">
                  Academic Year {college.activeYearLabel}
                </span>
              )}
            </div>
          </Link>

          <nav aria-label="College navigation" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--cs-soft-blue)] text-[var(--cs-brand)]"
                      : "text-[var(--cs-muted)] hover:text-[var(--cs-ink)] hover:bg-[var(--cs-bg)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle className="text-[var(--cs-ink)] border border-[var(--cs-border)] bg-[var(--cs-bg)]" />
            <Link
              href={staffPortalUrl}
              className="min-h-[38px] px-4 py-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--cs-brand)] text-white text-xs font-semibold hover:bg-[var(--cs-brand-hover)] transition-colors"
            >
              <span>Staff Portal</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Mobile Sub-Navigation */}
        <nav
          aria-label="Mobile college navigation"
          className="md:hidden border-t border-[var(--cs-border)] bg-[var(--cs-surface)] px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-[var(--cs-brand)] text-white"
                    : "bg-[var(--cs-bg)] text-[var(--cs-muted)] border border-[var(--cs-border)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Modern Footer */}
      <footer className="border-t border-[var(--cs-border)] border-t-4 border-t-[var(--cs-brand)] bg-[var(--cs-surface)] mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              {college.logoUrl ? (
                <img
                  src={college.logoUrl}
                  alt={college.name}
                  className="w-8 h-8 object-contain rounded-lg border border-[var(--cs-border)] bg-[var(--cs-bg)] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg cs-avatar flex items-center justify-center shrink-0">
                  <Logo variant="mark" size={18} color="white" label={college.name} />
                </div>
              )}
              <span className="font-semibold text-base text-[var(--cs-ink)]">
                {college.name}
              </span>
            </div>
            <p className="text-xs text-[var(--cs-muted)] leading-relaxed">
              Official student &amp; parent portal for weekly class timetables, academic programs,
              and faculty directory.
            </p>
            {college.activeYearLabel && (
              <div className="inline-flex items-center gap-1.5 text-xs text-[var(--cs-teal)] font-medium bg-[var(--cs-soft-teal)] px-2.5 py-1 rounded-md">
                <Calendar className="w-3.5 h-3.5" />
                <span>Academic Year {college.activeYearLabel}</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cs-muted)]">
              Explore
            </h2>
            <ul className="grid grid-cols-2 gap-2 text-sm">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="text-[var(--cs-muted)] hover:text-[var(--cs-brand)] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={staffPortalUrl}
                  className="text-[var(--cs-muted)] hover:text-[var(--cs-brand)] transition-colors"
                >
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cs-muted)]">
              Campus Contact
            </h2>
            <div className="space-y-2 text-xs text-[var(--cs-muted)]">
              {college.address ? (
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[var(--cs-brand)] shrink-0 mt-0.5" />
                  <span>{college.address}</span>
                </div>
              ) : null}
              {college.phone ? (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[var(--cs-teal)] shrink-0" />
                  <a
                    href={`tel:${college.phone}`}
                    className="hover:text-[var(--cs-brand)] transition-colors"
                  >
                    {college.phone}
                  </a>
                </div>
              ) : null}
              {college.email ? (
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--cs-violet)] shrink-0" />
                  <a
                    href={`mailto:${college.email}`}
                    className="hover:text-[var(--cs-brand)] transition-colors break-all"
                  >
                    {college.email}
                  </a>
                </div>
              ) : null}
              {!college.address && !college.phone && !college.email && (
                <p>Reach out to the college office for admissions and general inquiries.</p>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--cs-border)] bg-[var(--cs-bg)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--cs-muted)]">
            <span>
              &copy; {new Date().getFullYear()} {college.name}. All rights reserved.
            </span>
            <span>
              Powered by{" "}
              <a
                href={rootSiteUrl}
                className="font-medium text-[var(--cs-ink)] hover:text-[var(--cs-brand)] transition-colors"
              >
                {productName}
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
