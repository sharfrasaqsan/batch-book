import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { MARKETING_PLANS } from "@/content/pricing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { PricingSection } from "@/components/marketing/PricingSection";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
  description:
    "Run your tutorial college without spreadsheets. Timetables that cannot clash, student fees you can track, and teacher salaries worked out for you.",
  alternates: {
    canonical: `${siteConfig.siteUrl}/`,
  },
  openGraph: {
    title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
    description:
      "Timetables that cannot clash, fees you can track, teacher salaries worked out for you.",
    url: `${siteConfig.siteUrl}/`,
    siteName: siteConfig.productName,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
    description:
      "Timetables that cannot clash, fees you can track, teacher salaries worked out for you.",
  },
};

export default function MarketingHomePage() {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: config.productName,
      url: config.siteUrl,
      ...(config.contactEmail ? { email: config.contactEmail } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: config.productName,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      url: config.siteUrl,
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. Hero */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1C1F23] tracking-tight leading-[1.12]">
              {MARKETING_COPY.hero.headline}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#5F6670] leading-relaxed max-w-xl">
              {MARKETING_COPY.hero.subheadline}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-colors"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </a>
              )}
              <Link
                href="/login"
                className="min-h-[44px] px-3 py-2 inline-flex items-center text-sm font-medium text-[#1F5C4D] hover:underline"
              >
                {MARKETING_COPY.hero.secondaryCta}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* 2. Problems we solve */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.problems.heading}
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {MARKETING_COPY.problems.items.map((item) => (
              <div key={item.title} className="border-l-2 border-[#1F5C4D] pl-4">
                <h3 className="text-sm font-semibold text-[#1C1F23]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#5F6670] mt-1 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. What you get (editorial two-column rows) */}
      <section id="features" className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.features.heading}
          </h2>
          <p className="text-sm text-[#5F6670] mt-1">
            {MARKETING_COPY.features.subheading}
          </p>

          <div className="mt-8 divide-y divide-[#E4E1DA] border-t border-b border-[#E4E1DA]">
            {MARKETING_COPY.features.items.map((feat) => (
              <div
                key={feat.title}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-8"
              >
                <h3 className="md:col-span-5 text-sm font-semibold text-[#1C1F23]">
                  {feat.title}
                </h3>
                <p className="md:col-span-7 text-sm text-[#5F6670] leading-relaxed">
                  {feat.example}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How it works */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.howItWorks.heading}
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {MARKETING_COPY.howItWorks.steps.map((s) => (
              <div key={s.step} className="border-t border-[#E4E1DA] pt-4">
                <div className="text-xs font-mono font-semibold text-[#1F5C4D] tabular-nums">
                  {s.step}
                </div>
                <h3 className="text-sm font-semibold text-[#1C1F23] mt-2">{s.title}</h3>
                <p className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                  {s.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Privacy and security */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.security.heading}
          </h2>
          <p className="text-sm text-[#5F6670] mt-1">
            {MARKETING_COPY.security.subheading}
          </p>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {MARKETING_COPY.security.items.map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]"
              >
                <h3 className="text-sm font-semibold text-[#1C1F23]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Pricing */}
      <section id="pricing" className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            Pricing
          </h2>
          <p className="text-sm text-[#5F6670] mt-1 mb-6">
            Transparent LKR pricing. Pay manually by bank transfer or cash.
          </p>
          <PricingSection plans={MARKETING_PLANS} demoUrl={demoUrl} />
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.faq.heading}
          </h2>
          <dl className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            {MARKETING_COPY.faq.items.map((item) => (
              <div key={item.q} className="border-t border-[#E4E1DA] pt-4">
                <dt className="text-sm font-semibold text-[#1C1F23]">{item.q}</dt>
                <dd className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 8. Closing Call to Action */}
      <section className="bg-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              {MARKETING_COPY.cta.heading}
            </h2>
            <p className="text-sm text-[#5F6670] mt-1.5">
              {MARKETING_COPY.cta.subheading}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-colors"
              >
                {MARKETING_COPY.cta.primaryCta}
              </a>
            )}
            <Link
              href="/login"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-sm font-medium text-[#1C1F23] hover:border-[#1F5C4D] transition-colors"
            >
              {MARKETING_COPY.cta.secondaryCta}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
