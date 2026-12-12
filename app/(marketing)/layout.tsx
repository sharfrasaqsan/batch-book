import React from "react";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingChatbot } from "@/components/marketing/MarketingChatbot";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main pb-16 md:pb-0">
      <MarketingHeader productName={config.productName} demoUrl={demoUrl} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <MarketingFooter config={config} demoUrl={demoUrl} />

      {/* Browser-Only Marketing Chatbot & Desktop WhatsApp Launcher */}
      <MarketingChatbot productName={config.productName} demoUrl={demoUrl} />

      {/* Sticky Mobile Action Bar (< 768px) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border px-4 py-2 flex items-center gap-2">
        <Link
          href="/login"
          className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] border border-border bg-background text-xs font-medium text-text-main"
        >
          Log in
        </Link>
        {demoUrl ? (
          <a
            href={demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-xs font-medium"
          >
            Book a demo
          </a>
        ) : (
          <Link
            href="/demo"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-xs font-medium"
          >
            Book a demo
          </Link>
        )}
      </div>
    </div>
  );
}
