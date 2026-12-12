import React from "react";
import type { Metadata } from "next";
import { getSiteConfig } from "@/content/site";
import { MarketingPageBanner } from "@/components/marketing/MarketingPageBanner";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  title: `Terms of Service | ${siteConfig.productName}`,
  description: `Terms of Service for ${siteConfig.productName}.`,
  alternates: { canonical: `${siteConfig.siteUrl}/terms` },
};

export default function TermsPage() {
  const config = getSiteConfig();

  return (
    <>
      <MarketingPageBanner
        eyebrow="Legal & Billing Terms"
        title="Terms of Service"
        description="Draft for operational launch — subject to legal review."
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10 pb-16">
        <article className="rounded-2xl border border-border bg-surface shadow-xl p-6 sm:p-10 space-y-6 text-sm text-text-main leading-relaxed">

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">1. Service Overview</h2>
        <p className="text-text-muted">
          {config.productName} provides multi-tenant college administration software for tutorial colleges, including timetable scheduling, session marking, student fee recording, teacher salary calculations, and reporting.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">2. College Data Ownership</h2>
        <p className="text-text-muted">
          Each participating tutorial college retains full ownership and control of its student, guardian, teacher, timetable, fee, and salary records. The platform operator acts strictly as a service processor on the college&apos;s behalf and does not inspect or sell college operational data.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">3. Accounts &amp; Roles</h2>
        <p className="text-text-muted">
          College owners are responsible for managing their teachers&apos; access, verifying guardian consent before entering student details, and keeping login credentials secure.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">4. Subscriptions, One-Time Plans &amp; Manual Payments</h2>
        <p className="text-text-muted">
          Plans are billed monthly, yearly, or as a one-time payment (where offered) in LKR and settled via bank transfer or cash. If a recurring or fixed-term subscription expires past its grace period, operational access is locked without deleting data until payment is recorded.
        </p>
        <p className="text-text-muted">
          <strong>One-Time &amp; Lifetime Access Definition:</strong> Where a plan is offered with a one-time payment and no fixed end date (&ldquo;lifetime access&rdquo;), this grants access to the stated plan features and student limit for as long as the {config.productName} service continues to operate (not a perpetual guarantee). Where a fixed term in months is specified, access runs until the end of that term.
        </p>
        <p className="text-text-muted">
          <strong>Refunds, Discontinuation &amp; Data Export:</strong> Verified bank transfers and one-time payments are non-refundable once the college workspace is provisioned or extended, except where required by applicable law. If the service is ever discontinued, participating colleges will receive at least 60 days&apos; advance written notice and the ability to export their college data prior to shutdown.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">5. Deletion &amp; Contact</h2>
        <p className="text-text-muted">
          Colleges may request export or permanent deletion of their workspace data at any time.
          {config.contactEmail ? ` Contact us at ${config.contactEmail}.` : ""}
        </p>
      </section>
        </article>
      </div>
    </>
  );
}
