import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { MarketingPageBanner } from "@/components/marketing/MarketingPageBanner";
import { CheckCircle2, FileText, Landmark, Mail, Phone } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Book a Demo | ${siteConfig.productName}`,
  description:
    "Schedule a walkthrough for your tutorial college via WhatsApp or request a callback.",
  alternates: { canonical: "/demo" },
};

export default function DemoPage() {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <>
      <MarketingPageBanner
        eyebrow="Get Started"
        title="Book a walkthrough for your college"
        description="We provision your isolated college workspace with Grades 1–13 and walk you through timetables, fees, and teacher salaries."
      />

      <section className="border-b border-border bg-background pb-12 sm:pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10">
          <div className="rounded-2xl border border-border bg-surface shadow-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Direct Access &amp; Setup
              </div>

            <div className="flex flex-wrap gap-3">
              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover"
                >
                  Chat on WhatsApp
                </a>
              )}
              <Link
                href="/pricing"
                className="min-h-[44px] px-4 py-2.5 inline-flex items-center gap-1.5 justify-center rounded-[6px] border border-border bg-surface text-sm font-medium text-text-main hover:border-primary"
              >
                <Landmark className="w-4 h-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
                Subscribe via Bank Transfer
              </Link>
              <Link
                href="/login"
                className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-border bg-surface text-sm font-medium text-text-main"
              >
                Log in
              </Link>
            </div>

            {(config.contactPhone || config.contactEmail) && (
              <div className="flex flex-wrap gap-4 text-xs text-text-muted">
                {config.contactPhone && (
                  <a
                    href={`tel:${config.contactPhone}`}
                    className="inline-flex items-center gap-1.5 hover:text-primary"
                  >
                    <Phone className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    <span className="tabular-nums">{config.contactPhone}</span>
                  </a>
                )}
                {config.contactEmail && (
                  <a
                    href={`mailto:${config.contactEmail}`}
                    className="inline-flex items-center gap-1.5 hover:text-primary"
                  >
                    <Mail className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    <span>{config.contactEmail}</span>
                  </a>
                )}
              </div>
            )}

            {/* Day 1 Setup Checklist */}
            <div className="p-4 rounded-[6px] border border-border bg-surface space-y-2.5">
              <div className="text-xs font-semibold text-text-main">
                Day 1 Setup Checklist
              </div>
              {[
                "1. Sign in via your setup email & create Academic Year (e.g. 2026)",
                "2. Add your teachers & register students",
                "3. Create classes & clash-checked weekly timetable slots",
                "4. Record your first fee receipt & teacher salary payout",
              ].map((step) => (
                <div key={step} className="flex items-start gap-2 text-xs text-text-muted">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <DemoRequestForm />
          </div>
        </div>
        </div>
      </section>

      {/* What we cover in 15 minutes */}
      <section className="border-b border-border bg-surface">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              15-Minute Walkthrough Agenda
            </div>
            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
              What you will see in the live demo
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                step: "01",
                title: "Timetable & Clash Checks",
                desc: "How the system blocks teacher overlaps and enforces your 3-room capacity limit automatically.",
              },
              {
                step: "02",
                title: "Teacher Session Marking",
                desc: "How teachers mark Held or Missed sessions within the 3-day window and schedule make-up classes.",
              },
              {
                step: "03",
                title: "Cash & Bank Fee Tracking",
                desc: "Recording split or monthly student payments, admission fees, and printing numbered PDF receipts.",
              },
              {
                step: "04",
                title: "Automatic Teacher Salaries",
                desc: "How held sessions calculate teacher payouts and generate consolidated A4 salary invoice PDFs.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-[6px] border border-border bg-background space-y-2"
              >
                <div className="font-mono text-xs font-semibold text-primary tabular-nums">
                  {item.step}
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

      {/* Sample A4 PDF Previews */}
      <section className="border-b border-border bg-background">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Preview Real Output
            </div>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-text-main">
              Download sample A4 PDFs before you book
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-text-muted">
              Inspect the exact PDF layout your college gets for student fee receipts, teacher salary invoices, and monthly reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {[
              { label: "Fee Receipt PDF", type: "fee-receipt" },
              { label: "Salary Invoice PDF", type: "salary-invoice" },
              { label: "Monthly Report PDF", type: "monthly-report" },
            ].map((pdf) => (
              <a
                key={pdf.type}
                href={`/api/public/sample-pdf?type=${pdf.type}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2 rounded-[6px] border border-border bg-surface text-xs font-medium text-text-main hover:border-primary hover:text-primary"
              >
                <FileText className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                {pdf.label}
              </a>
            ))}
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
