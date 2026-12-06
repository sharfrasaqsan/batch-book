import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSiteConfig } from "@/content/site";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { ArrowRight, CheckCircle2 } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Setup & User Guide | ${siteConfig.productName}`,
  description:
    "Step-by-step visual guide for tutorial college owners: account setup, timetables, session marking, student fees, teacher salaries, and renewals.",
  alternates: { canonical: "/guide" },
};

const GUIDE_SECTIONS = [
  {
    id: "account-setup",
    badge: "Part 01",
    title: "Account Setup & First Login",
    summary:
      "Subscribe via bank transfer, activate your college workspace, and configure your first academic year in minutes.",
    image: "/images/guide/account-setup.jpg",
    imageAlt: "Illustration of a tutorial college owner setting up their account on a laptop",
    steps: [
      "Choose Starter, Growth, or Unlimited (monthly, yearly, or one-time where offered) on /pricing and submit your bank transfer slip.",
      "Once approved, open your setup email and set your permanent password.",
      "Log in to /owner and create your active Academic Year (for example, 2026).",
      "Add your college name, address, and (on Growth+) upload your logo for PDF headers.",
    ],
  },
  {
    id: "timetable-marking",
    badge: "Part 02",
    title: "Teachers, Classes, Timetable & 3-Day Marking",
    summary:
      "Add teachers and students, build a clash-free weekly schedule, and track every held or missed class.",
    image: "/images/guide/timetable-marking.jpg",
    imageAlt: "Illustration of a weekly timetable board with conflict-free shield checkmark",
    steps: [
      "Add teachers with their subject and salary split, then enrol students into Grade 1–13 classes.",
      "Create weekly timetable slots — the system blocks teacher overlaps and enforces your 3-room limit.",
      "Teachers log in to /teacher to view their schedule and mark Held or Missed within the 3-day window.",
      "Teachers can schedule make-up classes or request a date/status correction from the owner.",
    ],
  },
  {
    id: "fees-salaries",
    badge: "Part 03",
    title: "Monthly Fees & Automatic Teacher Salaries",
    summary:
      "Record cash, bank, or split student payments and pay teachers accurately from verified held sessions.",
    image: "/images/guide/fees-salaries.jpg",
    imageAlt: "Illustration of tuition fee receipts and teacher salary invoice ledger",
    steps: [
      "Collect monthly tuition and one-time admission fees under /owner/fees (cash, bank, or split).",
      "Download or print numbered A4 student fee receipts directly from any payment row.",
      "Review /owner/salary where teacher earnings are calculated automatically from marked sessions.",
      "Mark salaries paid and generate consolidated A4 salary invoice PDFs for each teacher.",
    ],
  },
  {
    id: "reports-renewal",
    badge: "Part 04",
    title: "Monthly Reports, Expiry Alerts & Renewals",
    summary:
      "Monitor monthly income, stay ahead of expiry with automatic reminders, and renew smoothly via bank transfer.",
    image: "/images/guide/reports-renewal.jpg",
    imageAlt: "Illustration of monthly PDF financial reports and subscription renewal alerts",
    steps: [
      "On Growth and Unlimited plans, open /owner/reports to export monthly summary, arrears, and salary PDFs.",
      "Watch your live blinking subscription days badge at the top of /owner Overview.",
      "On recurring plans, reminders arrive 7, 3, and 1 day before expiry (one-time lifetime plans never expire).",
      "Transfer your renewal amount to People's Bank and click I Have Paid on /owner/more/subscription.",
    ],
  },
];

export default function GuidePage() {
  return (
    <>
      <section className="border-b border-[#E4E1DA] bg-[#FAF9F6] bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Visual Guidance
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1F23]">
            How to run your college step by step
          </h1>
          <p className="mt-3 text-base text-[#5F6670] max-w-2xl">
            From setting up your account on Day 1 to generating monthly fee receipts, teacher salary invoices, and renewing your plan.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {GUIDE_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="px-3 py-1.5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-xs font-medium text-[#1C1F23] hover:border-[#1F5C4D] hover:text-[#1F5C4D]"
              >
                {sec.badge}: {sec.title.split(",")[0]}
              </a>
            ))}
          </div>
        </div>
      </section>

      {GUIDE_SECTIONS.map((sec, idx) => (
        <section
          key={sec.id}
          id={sec.id}
          className={`border-b border-[#E4E1DA] ${
            idx % 2 === 0 ? "bg-[#FFFFFF]" : "bg-[#FAF9F6]"
          }`}
        >
          <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className={`lg:col-span-6 space-y-4 ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
                {sec.badge}
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1F23]">
                {sec.title}
              </h2>
              <p className="text-sm text-[#5F6670] leading-relaxed">{sec.summary}</p>
              <ul className="space-y-2.5 pt-1">
                {sec.steps.map((step) => (
                  <li key={step} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1C1F23]">
                    <CheckCircle2
                      className="w-4 h-4 text-[#1F5C4D] shrink-0 mt-0.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`lg:col-span-6 ${idx % 2 === 1 ? "lg:order-1" : ""}`}>
              <div className="rounded-[8px] border border-[#E4E1DA] bg-[#FAF9F6] overflow-hidden">
                <Image
                  src={sec.image}
                  alt={sec.imageAlt}
                  width={1280}
                  height={800}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority={idx === 0}
                  className="w-full h-auto object-cover aspect-[16/10]"
                />
              </div>
            </div>
          </RevealOnScroll>
        </section>
      ))}

      <section className="bg-[#1F5C4D] text-[#FFFFFF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Need help getting started?</h2>
            <p className="text-xs sm:text-sm text-[#E6F0EC] mt-1">
              Book a guided 15-minute walkthrough or send us a message anytime.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pricing"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFFFFF] text-[#1F5C4D] text-xs sm:text-sm font-semibold hover:bg-[#FAF9F6]"
            >
              View Plans
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <Link
              href="/contact"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center rounded-[6px] border border-[#FFFFFF]/40 text-[#FFFFFF] text-xs sm:text-sm font-medium hover:bg-[#17473B]"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
