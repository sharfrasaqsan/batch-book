"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Logo } from "@/components/brand/Logo";
import { Menu, X } from "lucide-react";

export interface MarketingHeaderProps {
  productName: string;
  demoUrl: string | null;
}

const navLinks = [
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Guide", href: "/guide" },
  { label: "Security", href: "/security" },
  { label: "Demo", href: "/demo" },
  { label: "Contact", href: "/contact" },
];

export function MarketingHeader({ productName, demoUrl }: MarketingHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-border">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:px-3 focus:py-2 focus:rounded-[6px] focus:bg-primary focus:text-surface focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-[4px]"
        >
          <Logo variant="lockup" size="sm" productName={productName} />
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1 p-1 rounded-full border border-border bg-background/80 text-xs sm:text-sm"
        >
          {navLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full transition-all ${
                  active
                    ? "bg-surface text-primary font-semibold shadow-xs"
                    : "text-text-muted hover:text-text-main"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <ThemeToggle />
          <Link
            href="/login"
            className="min-h-[40px] px-3 py-2 inline-flex items-center text-sm font-medium text-text-main hover:text-primary transition-colors"
          >
            Log in
          </Link>
          {demoUrl ? (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              Book a demo
            </a>
          ) : (
            <Link
              href="/demo"
              className="min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              Book a demo
            </Link>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-1.5">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-marketing-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] border border-border text-text-main"
          >
            {menuOpen ? (
              <X className="w-5 h-5" strokeWidth={1.5} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <nav
          id="mobile-marketing-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-border bg-surface px-4 py-4 flex flex-col gap-3 text-sm"
        >
          {navLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`py-2 font-medium ${active ? "text-primary" : "text-text-main"}`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-border flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] border border-border text-text-main font-medium"
            >
              Log in
            </Link>
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary font-medium"
              >
                Book a demo
              </a>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
