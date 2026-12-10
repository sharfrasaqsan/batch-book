import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Calendar, Clock, Mail, MapPin, Phone } from "lucide-react";
import {
  loadPublicCollege,
  WEEKDAY_NAMES,
  WEEKDAY_ORDER,
} from "@/lib/public-college";
import { buildRootAppUrl } from "@/lib/tenant-domain";
import { CollegeSiteShell } from "@/components/public-college/CollegeSiteShell";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) return { title: "Contact Not Found" };
  return {
    title: `Contact & Campus Info — ${college.name}`,
    description: `Campus address, phone number, and class days for ${college.name}.`,
  };
}

export default async function PublicCollegeContactPage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) notFound();

  const activeWeekdays = WEEKDAY_ORDER.filter((d) =>
    college.slots.some((s) => s.weekday === d)
  );
  const staffPortalUrl = buildRootAppUrl("/login");

  return (
    <CollegeSiteShell college={college} activeTab="contact">
      <section className="cs-page-header text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium text-white">
            <MapPin className="w-3.5 h-3.5" />
            <span>Campus &amp; Admissions</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Contact {college.name}
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl">
            Reach out to the college office for new student admissions, class schedules, and
            general inquiries.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Campus Details Card */}
          <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 space-y-5">
            <h2 className="text-xl font-bold text-[var(--cs-ink)]">Campus Information</h2>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--cs-soft-blue)] text-[var(--cs-brand)] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[var(--cs-muted)]">Address</p>
                  <p className="text-[var(--cs-ink)] mt-0.5">
                    {college.address || "Contact administration for campus directions."}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--cs-soft-teal)] text-[var(--cs-teal)] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[var(--cs-muted)]">Phone</p>
                  {college.phone ? (
                    <a
                      href={`tel:${college.phone}`}
                      className="text-[var(--cs-ink)] font-semibold hover:text-[var(--cs-brand)] transition-colors mt-0.5 inline-block"
                    >
                      {college.phone}
                    </a>
                  ) : (
                    <p className="text-[var(--cs-ink)] mt-0.5">Available at the college office.</p>
                  )}
                </div>
              </div>

              {college.email && (
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--cs-soft-rose)] text-[var(--cs-rose)] flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[var(--cs-muted)]">Email</p>
                    <a
                      href={`mailto:${college.email}`}
                      className="text-[var(--cs-ink)] font-semibold hover:text-[var(--cs-brand)] transition-colors mt-0.5 inline-block break-all"
                    >
                      {college.email}
                    </a>
                  </div>
                </div>
              )}

              {college.activeYearLabel && (
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--cs-soft-violet)] text-[var(--cs-violet)] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[var(--cs-muted)]">
                      Current Academic Year
                    </p>
                    <p className="text-[var(--cs-ink)] font-medium mt-0.5">
                      {college.activeYearLabel}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Operating Days + Staff Portal */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[var(--cs-brand)]" />
                <h2 className="text-xl font-bold text-[var(--cs-ink)]">Scheduled Class Days</h2>
              </div>
              {activeWeekdays.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {activeWeekdays.map((d) => (
                    <span
                      key={d}
                      className="px-3 py-1.5 rounded-lg bg-[var(--cs-soft-blue)] text-xs font-semibold text-[var(--cs-brand)]"
                    >
                      {WEEKDAY_NAMES[d]}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--cs-muted)]">
                  Class operating days will appear once the timetable is published.
                </p>
              )}
              <Link
                href="/timetable"
                className="inline-block text-xs font-semibold text-[var(--cs-brand)] hover:underline pt-1"
              >
                View exact session times &rarr;
              </Link>
            </div>

            <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 space-y-3">
              <h2 className="text-lg font-bold text-[var(--cs-ink)]">
                Are you a teacher or college administrator?
              </h2>
              <p className="text-xs text-[var(--cs-muted)] leading-relaxed">
                Sign in to the staff portal to manage classes, mark session attendance, or review
                timetables.
              </p>
              <a
                href={staffPortalUrl}
                className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-[var(--cs-brand)] text-white text-xs font-semibold hover:bg-[var(--cs-brand-hover)] transition-colors"
              >
                <span>Open Staff Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </CollegeSiteShell>
  );
}
