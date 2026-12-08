import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig } from "@/content/site";
import { MARKETING_COPY } from "@/content/marketing";
import { Lock, Check, X } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Security & Data Isolation | ${siteConfig.productName}`,
  description:
    "Per-college Postgres Row Level Security, role boundaries, and privacy architecture.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return (
    <>
      <section className="border-b border-primary-hover bg-primary text-on-primary">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary-soft-hover">
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            Database-Enforced Security
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-surface">
            {MARKETING_COPY.security.heading}
          </h1>
          <p className="text-base text-primary-soft mt-2 max-w-2xl">
            {MARKETING_COPY.security.subheading}
          </p>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {MARKETING_COPY.security.items.map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-[6px] border border-primary bg-primary-hover"
              >
                <h2 className="text-sm font-semibold text-surface">{item.title}</h2>
                <p className="text-xs sm:text-sm text-primary-soft mt-1.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="font-serif text-2xl font-semibold text-text-main mb-6">
            Role Access Matrix
          </h2>
          <div className="rounded-[6px] border border-border bg-surface overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-border bg-background text-text-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Data Area</th>
                  <th className="py-3 px-4 font-semibold text-center">College Owner</th>
                  <th className="py-3 px-4 font-semibold text-center">Teacher</th>
                  <th className="py-3 px-4 font-semibold text-center">Platform Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-text-main">
                {[
                  { area: "Own Timetable & Session Marking", owner: true, teacher: true, operator: false },
                  { area: "Own College Student & Fee Records", owner: true, teacher: false, operator: false },
                  { area: "Own Salary Invoices", owner: true, teacher: true, operator: false },
                  { area: "Other Colleges' Data", owner: false, teacher: false, operator: false },
                ].map((row) => (
                  <tr key={row.area}>
                    <td className="py-3 px-4 font-medium">{row.area}</td>
                    {[row.owner, row.teacher, row.operator].map((allowed, i) => (
                      <td key={i} className="py-3 px-4 text-center">
                        {allowed ? (
                          <Check className="w-4 h-4 text-primary inline" strokeWidth={2} aria-label="Allowed" />
                        ) : (
                          <X className="w-4 h-4 text-text-muted inline" strokeWidth={1.5} aria-label="Blocked" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 text-xs">
            <Link href="/privacy" className="text-primary font-medium hover:underline">
              Read Privacy Policy →
            </Link>
            <Link href="/terms" className="text-primary font-medium hover:underline">
              Read Terms of Service →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
