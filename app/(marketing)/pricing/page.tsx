import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_PLANS } from "@/content/pricing";
import { MARKETING_COPY } from "@/content/marketing";
import { PricingSection } from "@/components/marketing/PricingSection";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { ChevronDown } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Pricing & FAQ | ${siteConfig.productName}`,
  description:
    "Simple monthly and yearly LKR plans for tutorial colleges of every size, plus answers to common questions.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <>
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6] bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Plans &amp; Billing
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1F23]">
            Transparent LKR pricing
          </h1>
          <p className="mt-3 text-base text-[#5F6670] max-w-2xl">
            Start with a free trial. Pay manually by bank transfer or cash—no credit card required.
          </p>
        </div>
      </section>

      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <PricingSection plans={MARKETING_PLANS} demoUrl={demoUrl} />
        </div>
      </section>

      <section id="faq" className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Questions &amp; Answers
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              {MARKETING_COPY.faq.heading}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {MARKETING_COPY.faq.items.map((item) => (
              <details
                key={item.q}
                className="group rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] p-4"
              >
                <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-semibold text-[#1C1F23] min-h-[32px]">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="w-4 h-4 text-[#5F6670] shrink-0 transition-transform group-open:rotate-180"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </summary>
                <p className="text-xs sm:text-sm text-[#5F6670] mt-2.5 pt-2.5 border-t border-[#E4E1DA] leading-relaxed">
                  {item.a}
                </p>
              </details>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href="/demo"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B]"
            >
              Book a Demo
            </Link>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
