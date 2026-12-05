import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { SINHALA_COPY } from "@/content/marketing-i18n";
import { MARKETING_PLANS } from "@/content/pricing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { PricingSection } from "@/components/marketing/PricingSection";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `${siteConfig.productName} — සිංහල`,
  description: SINHALA_COPY.subheadline,
  alternates: { canonical: "/si" },
};

export default function SinhalaMarketingPage() {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <div lang="si">
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-[#E6F0EC] border border-[#C2DDD4] text-[#1F5C4D] text-[11px] font-semibold">
              {SINHALA_COPY.eyebrow}
            </div>
            <h1 className="mt-4 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1F23] leading-tight">
              {SINHALA_COPY.headline}
            </h1>
            <p className="mt-4 text-base text-[#5F6670] leading-relaxed">
              {SINHALA_COPY.subheadline}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B]"
                >
                  {SINHALA_COPY.primaryCta}
                </a>
              )}
              <Link
                href="/login"
                className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-sm font-medium text-[#1C1F23]"
              >
                {SINHALA_COPY.secondaryCta}
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <ProductPreview />
          </div>
        </div>
      </section>

      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1F23]">
            {SINHALA_COPY.problemsHeading}
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {SINHALA_COPY.problems.map((p, i) => (
              <div key={p.title} className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6]">
                <span className="text-xs font-mono font-semibold text-[#1F5C4D]">0{i + 1}</span>
                <h3 className="text-base font-semibold text-[#1C1F23] mt-2">{p.title}</h3>
                <p className="text-sm text-[#5F6670] mt-1.5 leading-relaxed">{p.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1F23]">
            {SINHALA_COPY.stepsHeading}
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {SINHALA_COPY.steps.map((s) => (
              <div key={s.step} className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
                <span className="text-xs font-mono font-semibold text-[#1F5C4D]">{s.step}</span>
                <h3 className="text-sm font-semibold text-[#1C1F23] mt-2">{s.title}</h3>
                <p className="text-xs text-[#5F6670] mt-1.5 leading-relaxed">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1F23]">
            {SINHALA_COPY.pricingHeading}
          </h2>
          <p className="text-sm text-[#5F6670] mt-1 mb-6">{SINHALA_COPY.pricingSub}</p>
          <PricingSection plans={MARKETING_PLANS} demoUrl={demoUrl} />
        </div>
      </section>

      <section className="bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1F23]">
              {SINHALA_COPY.ctaHeading}
            </h2>
            <p className="text-sm text-[#5F6670] mt-2">{SINHALA_COPY.ctaSub}</p>
          </div>
          <div className="lg:col-span-7">
            <DemoRequestForm />
          </div>
        </div>
      </section>
    </div>
  );
}
