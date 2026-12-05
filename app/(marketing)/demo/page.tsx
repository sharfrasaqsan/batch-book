import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";
import { CheckCircle2 } from "lucide-react";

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
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6] bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
              Get Started
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1F23]">
              Book a walkthrough for your college
            </h1>
            <p className="text-sm sm:text-base text-[#5F6670] leading-relaxed">
              We provision your isolated college workspace with Grades 1–13 and walk you through timetables, fees, and teacher salaries.
            </p>

            <div className="flex flex-wrap gap-3">
              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[6px] bg-[#1F5C4D] text-[#FFFFFF] text-sm font-medium hover:bg-[#17473B]"
                >
                  Chat on WhatsApp
                </a>
              )}
              <Link
                href="/login"
                className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-sm font-medium text-[#1C1F23]"
              >
                Existing College? Log in
              </Link>
            </div>

            {/* Day 1 Setup Checklist */}
            <div className="p-4 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] space-y-2.5">
              <div className="text-xs font-semibold text-[#1C1F23]">
                Day 1 Setup Checklist
              </div>
              {[
                "1. Sign in via your setup email & create Academic Year (e.g. 2026)",
                "2. Add your teachers & register students",
                "3. Create classes & clash-checked weekly timetable slots",
                "4. Record your first fee receipt & teacher salary payout",
              ].map((step) => (
                <div key={step} className="flex items-start gap-2 text-xs text-[#5F6670]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1F5C4D] shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <DemoRequestForm />
          </div>
        </div>
      </section>
    </>
  );
}
