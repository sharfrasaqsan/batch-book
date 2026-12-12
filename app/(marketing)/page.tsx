import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { CollegeSizeTabs } from "@/components/marketing/CollegeSizeTabs";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { ScreenshotGallery } from "@/components/marketing/ScreenshotLightbox";
import { Check, X, ArrowRight, Calendar, CreditCard, ShieldCheck, MessageSquare, BookOpen, Mail, Landmark, Globe, Download, Sparkles } from "lucide-react";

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
      offers: {
        "@type": "Offer",
        price: "1000",
        priceCurrency: "LKR",
      },
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. Flagship Indigo Hero */}
      <section className="relative overflow-hidden border-b border-primary-hover bg-primary text-on-primary">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24 sm:pt-20 sm:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-surface/15 border border-surface/25 text-primary-soft text-[11px] font-semibold uppercase tracking-wider">
              Built for Tutorial Colleges
            </div>
            <h1 className="mt-4 font-serif text-3xl sm:text-4xl lg:text-[48px] font-semibold text-on-primary tracking-tight leading-[1.08]">
              {MARKETING_COPY.hero.headline}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-primary-soft leading-relaxed max-w-xl">
              {MARKETING_COPY.hero.subheadline}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              {demoUrl ? (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-6 py-2.5 inline-flex items-center justify-center rounded-lg bg-surface text-primary text-sm font-semibold hover:bg-background transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 shadow-lg"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </a>
              ) : (
                <Link
                  href="/demo"
                  className="min-h-[46px] px-6 py-2.5 inline-flex items-center justify-center rounded-lg bg-surface text-primary text-sm font-semibold hover:bg-background transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 shadow-lg"
                >
                  {MARKETING_COPY.hero.primaryCta}
                </Link>
              )}
              <Link
                href="/login"
                className="min-h-[46px] px-5 py-2.5 inline-flex items-center justify-center rounded-lg border border-surface/35 bg-surface/10 text-sm font-semibold text-on-primary hover:bg-surface/20 transition-colors"
              >
                {MARKETING_COPY.hero.secondaryCta}
              </Link>
            </div>
            <p className="mt-3 text-xs text-primary-soft/90">
              14-day free trial &bull; Free onboarding assistance &bull; No card required
            </p>

            <div className="mt-8 pt-6 border-t border-surface/20 grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-semibold text-on-primary">Per-College RLS</div>
                <div className="text-primary-soft mt-0.5">Strict tenant isolation</div>
              </div>
              <div>
                <div className="font-semibold text-on-primary">LKR &amp; PDF Ready</div>
                <div className="text-primary-soft mt-0.5">Receipts &amp; invoices</div>
              </div>
              <div>
                <div className="font-semibold text-on-primary">Phone &amp; PC</div>
                <div className="text-primary-soft mt-0.5">Installable web app</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="rounded-2xl border border-surface/25 bg-surface p-2 shadow-2xl">
              <ProductPreview />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Overlapping Credibility Ribbon */}
      <section className="bg-surface pb-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-20">
          <div className="rounded-2xl border border-border bg-surface shadow-2xl p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
            {[
              { label: "Grades 1–13", sub: "Seeded automatically" },
              { label: "Per-College Room Lock", sub: "1–20 configurable halls" },
              { label: "3-Day Marking Window", sub: "Owner-approved edits" },
              { label: "Zero Fee Leaks", sub: "Teachers never see fees" },
            ].map((stat) => (
              <div key={stat.label} className="border-l-4 border-primary pl-3.5">
                <div className="font-semibold text-sm text-text-main">{stat.label}</div>
                <div className="text-text-muted mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Before vs After */}
      <section className="border-b border-border bg-surface">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Why colleges switch
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
              {MARKETING_COPY.problems.heading}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 sm:p-7 rounded-xl border border-danger-border border-t-4 border-t-danger bg-danger-bg space-y-4 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-danger-text">
                Without BatchBook
              </div>
              <ul className="space-y-3 text-sm text-text-main">
                {[
                  "Double-booked teachers discovered only when students arrive",
                  "Hours spent counting WhatsApp messages to calculate teacher pay",
                  "Lost paper receipts and disputed unpaid monthly fees",
                  "One spreadsheet shared with everyone—no role privacy",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <X className="w-4 h-4 text-danger-text shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 sm:p-7 rounded-xl border border-primary/30 border-t-4 border-t-primary bg-primary-soft space-y-4 shadow-md">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                With BatchBook
              </div>
              <ul className="space-y-3 text-sm text-text-main">
                {[
                  "Overlapping teacher, class, or 4th-hall slots refused automatically",
                  "Monthly teacher salaries computed from actual marked sessions",
                  "Sequential LKR receipt & salary invoice PDFs ready in one click",
                  "Strict database isolation between colleges, owners, and teachers",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 4. Built for Every Size */}
      <section className="border-b border-border bg-background">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="mb-6">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Flexible Setup
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
              Built for every size of tutorial college
            </h2>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-sm">
            <CollegeSizeTabs />
          </div>
        </RevealOnScroll>
      </section>

      {/* 5. How It Works (4 Steps) */}
      <section className="border-b border-border bg-surface">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              How It Works
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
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
                className="relative overflow-hidden p-5 sm:p-6 rounded-xl border border-border bg-background hover:border-primary/50 hover:shadow-lg transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 space-y-2.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-4 font-serif text-4xl font-bold text-border/80 select-none"
                >
                  {item.step}
                </span>
                <div className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-primary-soft text-primary font-mono text-[11px] font-semibold tabular-nums">
                  STEP {item.step}
                </div>
                <h3 className="font-serif text-base font-semibold text-text-main">
                  {item.title}
                </h3>
                <p className="text-xs text-text-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 5b. Real Product UI Showcase (Blurred & Privacy-Safe) */}
      <section className="border-b border-border bg-background">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Inside BatchBook
              </div>
              <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
                Clean, calm screens built for daily college operations
              </h2>
            </div>
            <Link
              href="/guide"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline shrink-0"
            >
              See full step-by-step guide
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <ScreenshotGallery
            columns={3}
            items={[
              {
                title: "Owner Command Dashboard",
                caption: "Live students, classes, teachers, today's slots, and attention alerts at a glance.",
                src: "/images/showcase/owner-dashboard.png",
                alt: "BatchBook Owner Dashboard showing active classes, students, and daily schedule",
              },
              {
                title: "Clash-Free Weekly Timetable",
                caption: "Visual weekday schedule that automatically blocks teacher overlaps and room limits.",
                src: "/images/showcase/timetable.png",
                alt: "BatchBook weekly timetable view with clash protection",
              },
              {
                title: "Automated Teacher Payroll",
                caption: "Calculates teacher earnings from paid fees and held sessions with 1-click PDF invoices.",
                src: "/images/showcase/owner-salary.png",
                alt: "BatchBook teacher salary calculation and payout screen",
              },
            ]}
          />
        </RevealOnScroll>
      </section>

      {/* 6. Compact Pricing & Bank Transfer Teaser */}
      <section className="border-b border-border bg-background">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Transparent LKR Pricing
              </div>
              <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
                Start from LKR 1,000/month &bull; 10% off yearly
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-text-muted">
                Pay easily via People&apos;s Bank transfer—no credit card or gateway fees.
              </p>
            </div>
            <Link
              href="/pricing"
              className="min-h-[42px] px-4 py-2 inline-flex items-center gap-1.5 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover shrink-0"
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
                className="p-5 rounded-[6px] border border-border bg-surface hover:border-primary transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-text-main">{tier.name}</h3>
                    <span className="text-[11px] text-text-muted">{tier.limit}</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-text-main tabular-nums">
                      {tier.price}
                    </span>
                    <span className="text-xs text-text-muted">/ month ({tier.yearly})</span>
                  </div>
                  <p className="text-xs text-text-muted mt-2">{tier.note}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                  Subscribe via Bank Transfer <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 7. Explore Pages Directory */}
      <section className="border-b border-border bg-surface">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-text-main mb-6">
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
                  className="group p-5 sm:p-6 rounded-xl border border-border bg-background hover:bg-surface hover:border-primary hover:shadow-lg transition-all duration-200 motion-safe-hover hover:-translate-y-0.5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-9 h-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-text-main">{card.title}</h3>
                    <p className="text-xs text-text-muted mt-1.5 leading-relaxed">{card.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    Explore{" "}
                    <ArrowRight
                      className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>

      {/* 7b. Branded Public College Website & Complete PDF Handbook */}
      <section className="border-b border-border bg-background">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 p-6 rounded-[8px] border border-border bg-surface flex flex-col justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-primary text-[11px] font-semibold uppercase tracking-wider">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                Included on Unlimited Plan
              </div>
              <h2 className="mt-3 font-serif text-xl sm:text-2xl font-semibold text-text-main">
                Your own branded college website, synced automatically
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-text-muted leading-relaxed">
                Students and parents can browse your live weekly timetable, classes, faculty directory, and campus contact page at your own subdomain — themed automatically from your college logo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/pricing"
                className="min-h-[40px] px-4 py-2 inline-flex items-center gap-1.5 rounded-[6px] bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-colors"
              >
                View Unlimited Plan
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/features"
                className="min-h-[40px] px-4 py-2 inline-flex items-center rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary hover:text-primary transition-colors"
              >
                Explore All Features
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-[8px] border border-border bg-surface flex flex-col justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-primary text-[11px] font-semibold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Day-1 Walkthrough
              </div>
              <h2 className="mt-3 font-serif text-xl sm:text-2xl font-semibold text-text-main">
                Complete Illustrated PDF Handbook
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-text-muted leading-relaxed">
                See the full workflow from login, timetable setup, and fee receipts to teacher class marking and salary payout in one printable PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/docs/BatchBook-Complete-User-Guide.pdf"
                target="_blank"
                rel="noopener noreferrer"
                download="BatchBook-Complete-User-Guide.pdf"
                className="min-h-[40px] px-4 py-2 inline-flex items-center gap-1.5 rounded-[6px] border border-primary bg-primary-soft text-primary text-xs font-semibold hover:bg-primary hover:text-on-primary transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download PDF Guide
              </a>
              <Link
                href="/guide"
                className="text-xs font-medium text-primary hover:underline"
              >
                Read Online &rarr;
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 8. Closing Call to Action */}
      <section className="bg-primary text-on-primary">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              Ready to replace your spreadsheets?
            </h2>
            <p className="text-xs sm:text-sm text-primary-soft mt-1">
              Start on Starter (LKR 1,000/mo) via bank transfer or book a 15-minute walkthrough.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pricing"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-1.5 rounded-[6px] bg-surface text-primary text-xs sm:text-sm font-semibold hover:bg-background"
            >
              Subscribe Now
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              href="/demo"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center rounded-[6px] border border-surface/40 text-surface text-xs sm:text-sm font-medium hover:bg-primary-hover"
            >
              Book a Demo
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
