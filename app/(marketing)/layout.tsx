import React from "react";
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
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1F23]">
      <MarketingHeader productName={config.productName} demoUrl={demoUrl} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <MarketingFooter config={config} demoUrl={demoUrl} />
    </div>
  );
}
