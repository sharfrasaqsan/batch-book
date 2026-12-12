import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig, getDemoWhatsAppUrl } from "@/content/site";
import { ContactForm } from "@/components/marketing/ContactForm";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { MarketingPageBanner } from "@/components/marketing/MarketingPageBanner";
import { ArrowRight, BookOpen, Calendar, ChevronDown, Clock, Landmark, Mail, MessageSquare, Phone } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Contact Us | ${siteConfig.productName}`,
  description:
    "Reach out to the BatchBook team for onboarding, pricing, or support questions.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const config = getSiteConfig();
  const demoUrl = getDemoWhatsAppUrl(config);

  return (
    <>
      <MarketingPageBanner
        eyebrow="Contact Us"
        title="Talk directly with our team"
        description="Every message sent here goes straight to our platform console so we can reply quickly."
      />

      <section className="border-b border-border bg-background pb-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10">
      <div className="rounded-2xl border border-border bg-surface shadow-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            Direct Channels
          </div>

          <div className="space-y-3 pt-1">
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3.5 rounded-[6px] border border-primary/30 bg-primary-soft/70 text-xs font-medium text-primary hover:bg-primary-soft"
              >
                <MessageSquare className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>Chat on WhatsApp (Fastest reply)</span>
              </a>
            )}
            {config.contactPhone && (
              <a
                href={`tel:${config.contactPhone}`}
                className="flex items-center gap-3 p-3.5 rounded-[6px] border border-border bg-surface text-xs font-medium text-text-main hover:border-primary"
              >
                <Phone className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                <span className="tabular-nums">{config.contactPhone}</span>
              </a>
            )}
            {config.contactEmail && (
              <a
                href={`mailto:${config.contactEmail}`}
                className="flex items-center gap-3 p-3.5 rounded-[6px] border border-border bg-surface text-xs font-medium text-text-main hover:border-primary"
              >
                <Mail className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                <span>{config.contactEmail}</span>
              </a>
            )}
          </div>

          <div className="p-4 rounded-[6px] border border-border bg-surface space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-text-main">
              <Clock className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
              <span>Support Hours (Sri Lanka)</span>
            </div>
            <p className="text-text-muted">
              Monday &ndash; Saturday, 9:00 AM &ndash; 8:00 PM SLST. Messages submitted here go straight to our team inbox for same-day follow-up.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactForm />
        </div>
      </div>
      </div>
    </section>

    {/* Quick Help Paths */}
    <section className="border-b border-border bg-surface">
      <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-2xl mb-8">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Quick Shortcuts
          </div>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
            Choose the fastest way to get started
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: Calendar,
              title: "Book a 15-min Walkthrough",
              desc: "See clash checks, fee receipts, and teacher salary PDFs live with our team.",
              href: "/demo",
              cta: "Schedule Demo",
            },
            {
              icon: Landmark,
              title: "Subscribe via Bank Transfer",
              desc: "Pick Starter (LKR 1,000/mo or one-time), Growth (LKR 1,500/mo), or Unlimited and upload your slip.",
              href: "/pricing",
              cta: "View Plans",
            },
            {
              icon: BookOpen,
              title: "Read the Setup Guide",
              desc: "Step-by-step illustrated walkthrough from Day 1 setup to monthly reports.",
              href: "/guide",
              cta: "Open Guide",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group p-5 rounded-[6px] border border-border bg-background hover:border-primary transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center">
                    <Icon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-base font-semibold text-text-main">
                    {item.title}
                  </h3>
                  <p className="text-xs text-text-muted leading-relaxed">{item.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                  {item.cta}
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </RevealOnScroll>
    </section>

    {/* Contact FAQ */}
    <section className="border-b border-border bg-background">
      <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-2xl mb-8">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Common Questions
          </div>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-text-main">
            Before you write in
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {[
            {
              q: "How quickly can my college go live?",
              a: "Once your bank transfer slip is verified on /pricing, we provision your college workspace and email your owner login link the same day.",
            },
            {
              q: "Can you help us set up our first academic year and classes?",
              a: "Yes. Every plan includes guided onboarding so you can get your academic year, teachers, and weekly timetable running smoothly.",
            },
            {
              q: "What if I already sent a bank transfer?",
              a: "If you already submitted your slip on /pricing or clicked I Have Paid inside /owner/more/subscription, our team is reviewing it—include your college name if you follow up here.",
            },
            {
              q: "Do you offer support in Sri Lanka?",
              a: "Yes. We support Sri Lankan tutorial colleges via WhatsApp, phone, and email during Monday–Saturday support hours.",
            },
          ].map((faq) => (
            <details
              key={faq.q}
              className="group rounded-[6px] border border-border bg-surface p-4"
            >
              <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-semibold text-text-main min-h-[32px] rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                <span>{faq.q}</span>
                <ChevronDown
                  className="w-4 h-4 text-text-muted shrink-0 transition-transform group-open:rotate-180"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </summary>
              <p className="text-xs sm:text-sm text-text-muted mt-2.5 pt-2.5 border-t border-border leading-relaxed">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </RevealOnScroll>
    </section>
  </>
  );
}
