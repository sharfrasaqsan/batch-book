import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { CollegeSizeTabs } from "@/components/marketing/CollegeSizeTabs";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { Check, X, ArrowRight, Calendar, CreditCard, ShieldCheck, MessageSquare, BookOpen, Mail, Landmark } from "lucide-react";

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

      {/* 5. How It Works (4 Steps) */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              How It Works
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
              From bank transfer to running classes in 4 steps
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                step: "01",
                title: "Pick a Plan & Transfer",
                desc: "Choose Starter, Growth, or Unlimited on /pricing and upload your People's Bank slip.",
              },
              {
                step: "02",
                title: "Workspace Activated",
                desc: "We verify your transfer, provision your college, and email your owner login link.",
              },
              {
                step: "03",
                title: "Teachers Mark Sessions",
                desc: "Add teachers, students, and clash-free slots. Teachers mark sessions in a 3-day window.",
              },
              {
                step: "04",
                title: "Fees & Salary PDFs",
                desc: "Collect cash/bank student fees, pay calculated teacher salaries, and export PDFs.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] space-y-2"
              >
                <div className="font-mono text-xs font-semibold text-[#1F5C4D] tabular-nums">
                  {item.step}
                </div>
                <h3 className="font-serif text-base font-semibold text-[#1C1F23]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#5F6670] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 6. Compact Pricing & Bank Transfer Teaser */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
                Transparent LKR Pricing
              </div>
              <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
                Start from LKR 1,000/month &bull; 10% off yearly
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5F6670]">
                Pay easily via People&apos;s Bank transfer—no credit card or gateway fees.
              </p>
            </div>
            <Link
              href="/pricing"
              className="min-h-[42px] px-4 py-2 inline-flex items-center gap-1.5 rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-xs font-medium hover:bg-[#17473B] shrink-0"
            >
              <Landmark className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              Compare Plans &amp; Subscribe
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                name: "Starter",
                price: "LKR 1,000",
                yearly: "LKR 10,800/yr",
                limit: "Up to 100 active students",
                note: "Core timetables, fee receipts & salary PDFs",
              },
              {
                name: "Growth",
                price: "LKR 1,500",
                yearly: "LKR 16,200/yr",
                limit: "Up to 300 active students",
                note: "Adds monthly PDF reports, Web Push & college logo",
              },
              {
                name: "Unlimited",
                price: "LKR 2,000",
                yearly: "LKR 21,600/yr",
                limit: "Unlimited active students",
                note: "Adds multi-college logins & priority onboarding",
              },
            ].map((tier) => (
              <Link
                key={tier.name}
                href="/pricing"
                className="p-5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] hover:border-[#1F5C4D] transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-[#1C1F23]">{tier.name}</h3>
                    <span className="text-[11px] text-[#5F6670]">{tier.limit}</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-[#1C1F23] tabular-nums">
                      {tier.price}
                    </span>
                    <span className="text-xs text-[#5F6670]">/ month ({tier.yearly})</span>
                  </div>
                  <p className="text-xs text-[#5F6670] mt-2">{tier.note}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5C4D]">
                  Subscribe via Bank Transfer <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 7. Explore Pages Directory */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23] mb-6">
            Explore the platform
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: "Features & Live Tools",
                desc: "Try the Timetable Clash Simulator, Salary Calculator, and Sample PDFs.",
                href: "/features",
                icon: Calendar,
              },
              {
                title: "Pricing & FAQ",
                desc: "Plans from LKR 1,000/mo (10% off yearly) with instant bank transfer upload.",
                href: "/pricing",
                icon: CreditCard,
              },
              {
                title: "Illustrated Setup Guide",
                desc: "Step-by-step visual guide from Day 1 setup to monthly salary invoices.",
                href: "/guide",
                icon: BookOpen,
              },
              {
                title: "Security & Isolation",
                desc: "See how Postgres Row Level Security isolates every college and role.",
                href: "/security",
                icon: ShieldCheck,
              },
              {
                title: "Book a Demo",
                desc: "Chat on WhatsApp or request a 15-minute walkthrough with our team.",
                href: "/demo",
                icon: MessageSquare,
              },
              {
                title: "Contact Us",
                desc: "Send a question directly to our team inbox for same-day support.",
                href: "/contact",
                icon: Mail,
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

      {/* 8. Closing Call to Action */}
      <section className="bg-[#1F5C4D] text-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              Ready to replace your spreadsheets?
            </h2>
            <p className="text-xs sm:text-sm text-[#E6F0EC] mt-1">
              Start on Starter (LKR 1,000/mo) via bank transfer or book a 15-minute walkthrough.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pricing"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFFFFF] text-[#1F5C4D] text-xs sm:text-sm font-semibold hover:bg-[#FAF9F6]"
            >
              Subscribe Now
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              href="/demo"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center rounded-[6px] border border-[#FFFFFF]/40 text-[#FFFFFF] text-xs sm:text-sm font-medium hover:bg-[#17473B]"
            >
              Book a Demo
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
