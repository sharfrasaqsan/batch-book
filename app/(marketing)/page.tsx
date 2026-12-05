import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { CollegeSizeTabs } from "@/components/marketing/CollegeSizeTabs";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { Check, X, ArrowRight, Calendar, CreditCard, ShieldCheck, MessageSquare } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
  description:
    "Run your tutorial college without spreadsheets. Timetables that cannot clash, student fees you can track, and teacher salaries worked out for you.",
  alternates: { canonical: "/" },
  openGraph: {
    title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
    description:
      "Timetables that cannot clash, fees you can track, teacher salaries worked out for you.",
    url: "/",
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

      {/* 1. Focused Hero */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6] bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F0EC] border border-[#C2DDD4] text-[#1F5C4D] text-[11px] font-semibold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1F5C4D] motion-safe:animate-pulse" aria-hidden="true" />
              Built for Tutorial Colleges
            </div>
            <h1 className="mt-4 font-serif text-3xl sm:text-4xl lg:text-[48px] font-semibold text-[#1C1F23] tracking-tight leading-[1.08]">
              {MARKETING_COPY.hero.headline}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#5F6670] leading-relaxed max-w-xl">
              {MARKETING_COPY.hero.subheadline}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              {demoUrl ? (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-6 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 shadow-[0_6px_18px_-6px_rgba(31,92,77,0.45)]"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </a>
              ) : (
                <Link
                  href="/demo"
                  className="min-h-[44px] px-6 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 shadow-[0_6px_18px_-6px_rgba(31,92,77,0.45)]"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </Link>
              )}
              <Link
                href="/login"
                className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-sm font-medium text-[#1C1F23] hover:border-[#1F5C4D] hover:text-[#1F5C4D] transition-colors"
              >
                {MARKETING_COPY.hero.secondaryCta}
              </Link>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E4E1DA] grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#1C1F23]">Per-College RLS</div>
                <div className="text-[#5F6670] mt-0.5">Strict tenant isolation</div>
              </div>
              <div>
                <div className="font-semibold text-[#1C1F23]">LKR &amp; PDF Ready</div>
                <div className="text-[#5F6670] mt-0.5">Receipts &amp; invoices</div>
              </div>
              <div>
                <div className="font-semibold text-[#1C1F23]">Phone &amp; PC</div>
                <div className="text-[#5F6670] mt-0.5">Installable web app</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* 2. Deep Emerald Credibility Strip */}
      <section className="border-b border-[#164439] bg-[#1F5C4D] text-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            { label: "Grades 1–13", sub: "Seeded automatically" },
            { label: "3-Hall Clash Lock", sub: "Enforced in Postgres" },
            { label: "3-Day Marking Window", sub: "Owner-approved edits" },
            { label: "Zero Fee Leaks", sub: "Teachers never see fees" },
          ].map((stat) => (
            <div key={stat.label} className="border-l-2 border-[#6EE7B7]/60 pl-3">
              <div className="font-semibold text-sm text-[#FFFFFF]">{stat.label}</div>
              <div className="text-[#D5E6DF] mt-0.5">{stat.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Before vs After */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Why colleges switch
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              {MARKETING_COPY.problems.heading}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-[6px] border border-[#F5C7C3] bg-[#FFF8F6] space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#A32A2A]">
                Without Tutorial College Manager
              </div>
              <ul className="space-y-3 text-sm text-[#1C1F23]">
                {[
                  "Double-booked teachers discovered only when students arrive",
                  "Hours spent counting WhatsApp messages to calculate teacher pay",
                  "Lost paper receipts and disputed unpaid monthly fees",
                  "One spreadsheet shared with everyone—no role privacy",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <X className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-[6px] border border-[#C2DDD4] bg-[#E6F0EC] space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#1F5C4D]">
                With Tutorial College Manager
              </div>
              <ul className="space-y-3 text-sm text-[#1C1F23]">
                {[
                  "Overlapping teacher, class, or 4th-hall slots refused automatically",
                  "Monthly teacher salaries computed from actual marked sessions",
                  "Sequential LKR receipt & salary invoice PDFs ready in one click",
                  "Strict database isolation between colleges, owners, and teachers",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#1F5C4D] shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 4. Built for Every Size */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="mb-6">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Flexible Setup
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              Built for every size of tutorial college
            </h2>
          </div>
          <CollegeSizeTabs />
        </RevealOnScroll>
      </section>

      {/* 5. Explore Pages Directory */}
      <section className="bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23] mb-6">
            Explore the platform
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: "Features & Live Tools",
                desc: "Try the Timetable Clash Simulator, Salary Calculator, and Sample PDFs.",
                href: "/features",
                icon: Calendar,
              },
              {
                title: "Pricing & FAQ",
                desc: "Estimate your LKR plan by student count and view monthly/yearly savings.",
                href: "/pricing",
                icon: CreditCard,
              },
              {
                title: "Security & Isolation",
                desc: "See how Postgres Row Level Security isolates every college and role.",
                href: "/security",
                icon: ShieldCheck,
              },
              {
                title: "Book a Demo",
                desc: "Chat on WhatsApp or request a callback with our Day 1 checklist.",
                href: "/demo",
                icon: MessageSquare,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] hover:bg-[#FFFFFF] hover:border-[#1F5C4D] transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-8 h-8 rounded-[6px] bg-[#E6F0EC] text-[#1F5C4D] flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#1C1F23]">{card.title}</h3>
                    <p className="text-xs text-[#5F6670] mt-1.5 leading-relaxed">{card.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5C4D]">
                    Explore <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
