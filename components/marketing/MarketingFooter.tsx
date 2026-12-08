import React from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import type { SiteConfig } from "@/content/site";

export interface MarketingFooterProps {
  config: SiteConfig;
  demoUrl: string | null;
}

export function MarketingFooter({ config, demoUrl }: MarketingFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface text-xs text-text-muted">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Logo variant="lockup" size="xs" productName={config.productName} />
          <div className="mt-1.5">
            &copy; {year} {config.productName}. Built for tutorial colleges.
          </div>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
          <Link href="/features" className="hover:text-text-main transition-colors">
            Features
          </Link>
          <Link href="/pricing" className="hover:text-text-main transition-colors">
            Pricing
          </Link>
          <Link href="/guide" className="hover:text-text-main transition-colors">
            Guide
          </Link>
          <Link href="/security" className="hover:text-text-main transition-colors">
            Security
          </Link>
          <Link href="/demo" className="hover:text-text-main transition-colors">
            Book a demo
          </Link>
          <Link href="/contact" className="hover:text-text-main transition-colors">
            Contact
          </Link>
          <Link href="/terms" className="hover:text-text-main transition-colors">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-text-main transition-colors">
            Privacy
          </Link>
          <Link href="/login" className="hover:text-text-main transition-colors">
            Log in
          </Link>
          {demoUrl && (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text-main transition-colors"
            >
              WhatsApp
            </a>
          )}
          {config.contactPhone && (
            <a
              href={`tel:${config.contactPhone.replace(/\s+/g, "")}`}
              className="hover:text-text-main transition-colors tabular-nums"
            >
              {config.contactPhone}
            </a>
          )}
          {config.contactEmail && (
            <a
              href={`mailto:${config.contactEmail}`}
              className="hover:text-text-main transition-colors"
            >
              {config.contactEmail}
            </a>
          )}
        </nav>
      </div>
    </footer>
  );
}
