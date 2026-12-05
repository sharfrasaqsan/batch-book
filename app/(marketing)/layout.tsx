import React from "react";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1F23] pb-16 md:pb-0">
      <MarketingHeader productName={config.productName} demoUrl={demoUrl} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <MarketingFooter config={config} demoUrl={demoUrl} />

      {/* Sticky Mobile Action Bar (< 768px) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF] border-t border-[#E4E1DA] px-4 py-2 flex items-center gap-2">
        <Link
          href="/login"
          className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-medium text-[#1C1F23]"
        >
          Log in
        </Link>
        {demoUrl ? (
          <a
            href={demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-xs font-medium"
          >
            Book a demo
          </a>
        ) : (
          <Link
            href="/demo"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-xs font-medium"
          >
            Book a demo
          </Link>
        )}
      </div>
    </div>
  );
}
