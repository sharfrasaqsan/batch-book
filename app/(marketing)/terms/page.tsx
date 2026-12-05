import React from "react";
import type { Metadata } from "next";
import { getSiteConfig } from "@/content/site";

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
    <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6 text-sm text-[#1C1F23] leading-relaxed">
      <h1 className="font-serif text-3xl font-semibold text-[#1C1F23]">Terms of Service</h1>
      <p className="text-xs text-[#5F6670]">Draft for operational launch — subject to legal review.</p>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">1. Service Overview</h2>
        <p className="text-[#5F6670]">
          {config.productName} provides multi-tenant college administration software for tutorial colleges, including timetable scheduling, session marking, student fee recording, teacher salary calculations, and reporting.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">2. College Data Ownership</h2>
        <p className="text-[#5F6670]">
          Each participating tutorial college retains full ownership and control of its student, guardian, teacher, timetable, fee, and salary records. The platform operator acts strictly as a service processor on the college&apos;s behalf and does not inspect or sell college operational data.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">3. Accounts &amp; Roles</h2>
        <p className="text-[#5F6670]">
          College owners are responsible for managing their teachers&apos; access, verifying guardian consent before entering student details, and keeping login credentials secure.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">4. Subscriptions &amp; Manual Payments</h2>
        <p className="text-[#5F6670]">
          Subscriptions are billed monthly or yearly in LKR and settled via bank transfer or cash. If a subscription expires past its grace period, operational access is locked without deleting data until payment is recorded.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold">5. Deletion &amp; Contact</h2>
        <p className="text-[#5F6670]">
          Colleges may request export or permanent deletion of their workspace data at any time.
          {config.contactEmail ? ` Contact us at ${config.contactEmail}.` : ""}
        </p>
      </section>
    </article>
  );
}
