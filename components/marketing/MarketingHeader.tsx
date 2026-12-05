"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export interface MarketingHeaderProps {
  productName: string;
  demoUrl: string | null;
}

export function MarketingHeader({ productName, demoUrl }: MarketingHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#E4E1DA]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:px-3 focus:py-2 focus:rounded-[6px] focus:bg-[#1F5C4D] focus:text-[#FFFFFF] focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="font-serif font-semibold text-lg text-[#1C1F23] tracking-tight focus-visible:outline-2 focus-visible:outline-[#1F5C4D] focus-visible:outline-offset-2 rounded-[4px]"
        >
          {productName}
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm">
          <Link
            href="/#features"
            className="text-[#5F6670] hover:text-[#1C1F23] transition-colors"
          >
            Features
          </Link>
          <Link
            href="/#pricing"
            className="text-[#5F6670] hover:text-[#1C1F23] transition-colors"
          >
            Pricing
          </Link>
          <Link
            href="/#faq"
            className="text-[#5F6670] hover:text-[#1C1F23] transition-colors"
          >
            FAQ
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-1 text-xs border border-[#E4E1DA] rounded-[6px] p-0.5 bg-[#FAF9F6]">
            <Link href="/" className="px-2 py-1 rounded-[4px] hover:bg-[#FFFFFF] text-[#1C1F23]">
              EN
            </Link>
            <Link href="/si" className="px-2 py-1 rounded-[4px] hover:bg-[#FFFFFF] text-[#5F6670] hover:text-[#1C1F23]">
              සිංහල
            </Link>
            <Link href="/ta" className="px-2 py-1 rounded-[4px] hover:bg-[#FFFFFF] text-[#5F6670] hover:text-[#1C1F23]">
              தமிழ்
            </Link>
          </div>
          <Link
            href="/login"
            className="min-h-[40px] px-3 py-2 inline-flex items-center text-sm font-medium text-[#1C1F23] hover:text-[#1F5C4D] transition-colors"
          >
            Log in
          </Link>
          {demoUrl && (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-colors"
            >
              Book a demo
            </a>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="mobile-marketing-nav"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] text-[#1C1F23]"
        >
          {menuOpen ? (
            <X className="w-5 h-5" strokeWidth={1.5} />
          ) : (
            <Menu className="w-5 h-5" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <nav
          id="mobile-marketing-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E4E1DA] bg-[#FFFFFF] px-4 py-4 flex flex-col gap-3 text-sm"
        >
          <Link
            href="/#features"
            onClick={() => setMenuOpen(false)}
            className="py-2 text-[#1C1F23] font-medium"
          >
            Features
          </Link>
          <Link
            href="/#pricing"
            onClick={() => setMenuOpen(false)}
            className="py-2 text-[#1C1F23] font-medium"
          >
            Pricing
          </Link>
          <Link
            href="/#faq"
            onClick={() => setMenuOpen(false)}
            className="py-2 text-[#1C1F23] font-medium"
          >
            FAQ
          </Link>
          <div className="flex items-center gap-2 py-1 text-xs">
            <Link href="/" onClick={() => setMenuOpen(false)} className="px-2.5 py-1 rounded-[4px] border border-[#E4E1DA]">
              EN
            </Link>
            <Link href="/si" onClick={() => setMenuOpen(false)} className="px-2.5 py-1 rounded-[4px] border border-[#E4E1DA]">
              සිංහල
            </Link>
            <Link href="/ta" onClick={() => setMenuOpen(false)} className="px-2.5 py-1 rounded-[4px] border border-[#E4E1DA]">
              தமிழ்
            </Link>
          </div>
          <div className="pt-2 border-t border-[#E4E1DA] flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] text-[#1C1F23] font-medium"
            >
              Log in
            </Link>
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] font-medium"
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
