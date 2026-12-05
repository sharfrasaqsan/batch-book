import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { MARKETING_PLANS } from "@/content/pricing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { PortalShowcase } from "@/components/marketing/PortalShowcase";
import { ClashSimulator } from "@/components/marketing/ClashSimulator";
import { PricingSection } from "@/components/marketing/PricingSection";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import {
  ShieldCheck,
  Calendar,
  CreditCard,
  FileText,
  Bell,
  Users,
  Clock,
  GraduationCap,
  ChevronDown,
  Lock,
  Check,
  X,
  Download,
} from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `${siteConfig.productName} — Timetables, Fees & Teacher Salaries`,
  description:
    "Run your tutorial college without spreadsheets. Timetables that cannot clash, student fees you can track, and teacher salaries worked out for you.",
  alternates: {
    canonical: "/",
  },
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

const featureIcons = [
  GraduationCap,
  Calendar,
  Users,
  Clock,
  CreditCard,
  FileText,
  FileText,
  Bell,
  ShieldCheck,
];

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
              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-6 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B] transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 shadow-[0_6px_18px_-6px_rgba(31,92,77,0.45)]"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </a>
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

      {/* Credibility & Architecture Strip */}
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

      {/* 2. Problems we solve (Before vs After comparison) */}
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
            {/* Before */}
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

            {/* After */}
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

      {/* 2b. Interactive Portal Showcase */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="mb-6">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Inside the system
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              One workspace for owners, another for teachers
            </h2>
            <p className="text-sm text-[#5F6670] mt-1">
              Switch views below to see how daily timetables, marking, and salary invoices work together.
            </p>
          </div>
          <PortalShowcase />

          <div className="mt-6">
            <ClashSimulator />
          </div>

          {/* Sample PDF Previews */}
          <div className="mt-6 p-4 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#1C1F23]">
                Inspect Sample A4 PDFs
              </div>
              <div className="text-xs text-[#5F6670] mt-0.5">
                Download real PDFs generated with demonstration data.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { type: "receipt", label: "Sample Fee Receipt" },
                { type: "invoice", label: "Sample Salary Invoice" },
                { type: "report", label: "Sample Monthly Report" },
              ].map((pdf) => (
                <a
                  key={pdf.type}
                  href={`/api/public/sample-pdf?type=${pdf.type}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-medium text-[#1C1F23] hover:border-[#1F5C4D] hover:text-[#1F5C4D] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {pdf.label}
                </a>
              ))}
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 3. What you get (editorial two-column rows) */}
      <section id="features" className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Complete Feature Set
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              {MARKETING_COPY.features.heading}
            </h2>
            <p className="text-sm text-[#5F6670] mt-1">
              {MARKETING_COPY.features.subheading}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MARKETING_COPY.features.items.map((feat, idx) => {
              const Icon = featureIcons[idx] || ShieldCheck;
              return (
                <div
                  key={feat.title}
                  className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] hover:bg-[#FFFFFF] hover:border-[#1F5C4D]/50 transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 flex flex-col gap-3"
                >
                  <div className="w-9 h-9 rounded-[6px] bg-[#E6F0EC] border border-[#C2DDD4] text-[#1F5C4D] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1F23]">
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                      {feat.example}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>

      {/* 4. How it works */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Onboarding
          </div>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.howItWorks.heading}
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {MARKETING_COPY.howItWorks.steps.map((s) => (
              <div
                key={s.step}
                className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]"
              >
                <div className="inline-flex items-center justify-center px-2 py-0.5 rounded-[4px] bg-[#E6F0EC] text-xs font-mono font-semibold text-[#1F5C4D] tabular-nums">
                  {s.step}
                </div>
                <h3 className="text-sm font-semibold text-[#1C1F23] mt-3">{s.title}</h3>
                <p className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                  {s.detail}
                </p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 5. Privacy and security (Deep Emerald Brand Band matching /login) */}
      <section className="border-b border-[#164439] bg-[#1F5C4D] text-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D5E6DF]">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              Database-Enforced Security
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#FFFFFF]">
              {MARKETING_COPY.security.heading}
            </h2>
            <p className="text-sm text-[#E6F0EC] mt-1.5">
              {MARKETING_COPY.security.subheading}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {MARKETING_COPY.security.items.map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-[6px] border border-[#2D806D] bg-[#164439]"
              >
                <h3 className="text-sm font-semibold text-[#FFFFFF]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#E6F0EC] mt-1.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Role Access Matrix */}
          <div className="mt-8 rounded-[6px] border border-[#2D806D] bg-[#164439] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#2D806D] text-[#D5E6DF]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Data Area</th>
                  <th className="py-3 px-4 font-semibold text-center">College Owner</th>
                  <th className="py-3 px-4 font-semibold text-center">Teacher</th>
                  <th className="py-3 px-4 font-semibold text-center">Platform Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D806D]/60 text-[#E6F0EC]">
                {[
                  { area: "Own Timetable & Session Marking", owner: true, teacher: true, operator: false },
                  { area: "Own College Student & Fee Records", owner: true, teacher: false, operator: false },
                  { area: "Own Salary Invoices", owner: true, teacher: true, operator: false },
                  { area: "Other Colleges' Data", owner: false, teacher: false, operator: false },
                ].map((row) => (
                  <tr key={row.area}>
                    <td className="py-2.5 px-4 font-medium text-[#FFFFFF]">{row.area}</td>
                    {[row.owner, row.teacher, row.operator].map((allowed, i) => (
                      <td key={i} className="py-2.5 px-4 text-center">
                        {allowed ? (
                          <Check className="w-4 h-4 text-[#6EE7B7] inline" strokeWidth={2} aria-label="Allowed" />
                        ) : (
                          <X className="w-4 h-4 text-[#9CA3AF] inline" strokeWidth={1.5} aria-label="Blocked" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealOnScroll>
      </section>

      {/* 6. Pricing */}
      <section id="pricing" className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Plans
          </div>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            Pricing
          </h2>
          <p className="text-sm text-[#5F6670] mt-1 mb-6">
            Transparent LKR pricing. Pay manually by bank transfer or cash.
          </p>
          <PricingSection plans={MARKETING_PLANS} demoUrl={demoUrl} />
        </RevealOnScroll>
      </section>

      {/* 7. FAQ */}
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
        </RevealOnScroll>
      </section>

      {/* 8. Closing Call to Action & Demo Callback Form */}
      <section className="bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              {MARKETING_COPY.cta.heading}
            </h2>
            <p className="text-sm text-[#5F6670] mt-1.5">
              {MARKETING_COPY.cta.subheading}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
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
          <div className="lg:col-span-7">
            <DemoRequestForm />
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
