import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { PortalShowcase } from "@/components/marketing/PortalShowcase";
import { ClashSimulator } from "@/components/marketing/ClashSimulator";
import { SalaryCalculator } from "@/components/marketing/SalaryCalculator";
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
  Download,
} from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Features & Live Tools | ${siteConfig.productName}`,
  description:
    "Explore timetable clash checks, teacher 3-day session marking, LKR fee receipts, salary invoice PDFs, and monthly reports.",
  alternates: { canonical: "/features" },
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

export default function FeaturesPage() {
  return (
    <>
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6] bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Interactive Workspace
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1F23]">
            Every tool your college needs, in one place
          </h1>
          <p className="mt-3 text-base text-[#5F6670] max-w-2xl">
            Test our live timetable clash guard, estimate teacher payouts, and download sample A4 PDFs below.
          </p>
        </div>
      </section>

      {/* Interactive Portal Showcase + Simulators + Sample PDFs */}
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <PortalShowcase />
          <ClashSimulator />
          <SalaryCalculator />

          <div className="p-4 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
        </div>
      </section>

      {/* Complete Feature Grid */}
      <section className="border-b border-[#E4E1DA] bg-[#FFFFFF]">
        <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
            {MARKETING_COPY.features.heading}
          </h2>
          <p className="text-sm text-[#5F6670] mt-1">
            {MARKETING_COPY.features.subheading}
          </p>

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
                    <h3 className="text-sm font-semibold text-[#1C1F23]">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-[#5F6670] mt-1.5 leading-relaxed">
                      {feat.example}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href="/pricing"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B]"
            >
              View Pricing &amp; Plans
            </Link>
            <Link
              href="/demo"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FAF9F6] text-sm font-medium text-[#1C1F23] hover:border-[#1F5C4D]"
            >
              Book a Demo
            </Link>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
