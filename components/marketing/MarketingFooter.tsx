import React from "react";
import Link from "next/link";
import { Mail, Phone, MessageCircle, FileDown, ShieldCheck, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import type { SiteConfig } from "@/content/site";

export interface MarketingFooterProps {
  config: SiteConfig;
  demoUrl: string | null;
}

export function MarketingFooter({ config, demoUrl }: MarketingFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border border-t-4 border-t-primary bg-surface text-text-muted">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        {/* Top Multi-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand Column (4 cols) */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center">
              <Logo variant="lockup" size="sm" productName={config.productName} />
            </Link>
            <p className="text-xs leading-relaxed text-text-muted max-w-xs">
              Built for Sri Lankan tutorial colleges. Manage clash-free timetables, student fee ledgers, automatic teacher salaries, and monthly PDF reports in one calm workspace.
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-primary text-[11px] font-medium">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>14-day free trial &bull; LKR billing</span>
            </div>
          </div>

          {/* Product Column (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-main">
              Product
            </h2>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/features" className="hover:text-primary transition-colors">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-primary transition-colors">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-primary transition-colors">
                  Security &amp; Isolation
                </Link>
              </li>
              <li>
                <Link href="/demo" className="hover:text-primary transition-colors">
                  Book a Walkthrough
                </Link>
              </li>
            </ul>
          </div>

          {/* Resources Column (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-main">
              Resources
            </h2>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/guide" className="hover:text-primary transition-colors">
                  Owner &amp; Teacher Guide
                </Link>
              </li>
              <li>
                <a
                  href="/docs/BatchBook-Complete-User-Guide.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-primary transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>PDF Handbook</span>
                </a>
              </li>
              <li>
                <Link href="/contact" className="hover:text-primary transition-colors">
                  Help &amp; Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 font-medium text-text-main hover:text-primary transition-colors"
                >
                  <span>Staff Login</span>
                  <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal Column (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-main">
              Legal
            </h2>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/terms" className="hover:text-primary transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Support Column (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-main">
              Support
            </h2>
            <ul className="space-y-2.5 text-xs">
              {demoUrl && (
                <li>
                  <a
                    href={demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-primary transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                    <span>WhatsApp Support</span>
                  </a>
                </li>
              )}
              {config.contactPhone && (
                <li>
                  <a
                    href={`tel:${config.contactPhone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center gap-1.5 hover:text-primary transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{config.contactPhone}</span>
                  </a>
                </li>
              )}
              {config.contactEmail && (
                <li>
                  <a
                    href={`mailto:${config.contactEmail}`}
                    className="inline-flex items-center gap-1.5 hover:text-primary transition-colors break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{config.contactEmail}</span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Region Bar */}
        <div className="mt-10 pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            &copy; {year} {config.productName}. All rights reserved. Built for tutorial colleges.
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-muted">
            <span>Currency: LKR</span>
            <span>&bull;</span>
            <span>Timezone: Asia/Colombo</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
