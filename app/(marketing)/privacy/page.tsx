import React from "react";
import type { Metadata } from "next";
import { getSiteConfig } from "@/content/site";
import { MarketingPageBanner } from "@/components/marketing/MarketingPageBanner";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  title: `Privacy Policy | ${siteConfig.productName}`,
  description: `Privacy Policy for ${siteConfig.productName}.`,
  alternates: { canonical: `${siteConfig.siteUrl}/privacy` },
};

export default function PrivacyPage() {
  const config = getSiteConfig();

  return (
    <>
      <MarketingPageBanner
        eyebrow="Data & Privacy"
        title="Privacy Policy"
        description="Draft for operational launch — subject to legal review."
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10 pb-16">
        <article className="rounded-2xl border border-border bg-surface shadow-xl p-6 sm:p-10 space-y-6 text-sm text-text-main leading-relaxed">

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">1. Controller &amp; Processor</h2>
        <p className="text-text-muted">
          Each tutorial college controls the student, guardian, teacher, fee, and salary data entered into its workspace. {config.productName} processes that data solely on the college&apos;s behalf to provide the service.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">2. What Is Stored &amp; Where</h2>
        <p className="text-text-muted">
          We store college profile details, user account credentials, timetable slots, marked sessions, student/guardian contact details, fee records, salary records, and notification preferences. Data is hosted in Supabase Postgres in the{" "}
          <span className="font-medium text-text-main">{config.supabaseRegion}</span> region with strict per-college Row Level Security.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">3. No Selling of Data &amp; Essential Cookies Only</h2>
        <p className="text-text-muted">
          We never sell, rent, or share college or student data with third-party advertisers. The application uses only essential cookies required for authentication sessions, active college selection, academic year selection, and light/dark theme preference.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">4. Retention &amp; Deletion</h2>
        <p className="text-text-muted">
          College records remain intact while active or temporarily locked so nothing is lost by accident. Permanent deletion of a college workspace is performed upon verified owner request.
          {config.contactEmail ? ` Contact: ${config.contactEmail}.` : ""}
        </p>
      </section>
        </article>
      </div>
    </>
  );
}
