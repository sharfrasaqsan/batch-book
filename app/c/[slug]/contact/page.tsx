import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import {
  loadPublicCollege,
  WEEKDAY_NAMES,
  WEEKDAY_ORDER,
} from "@/lib/public-college";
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
  const staffPortalUrl = "/login";

  return (
    <CollegeSiteShell college={college} activeTab="contact">
      <section className="cs-page-header text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-14 sm:pb-20 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-medium text-white">
            <MapPin className="w-3.5 h-3.5" />
            <span>Campus &amp; Admissions</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight">
            Contact {college.name}
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl">
            Reach out to the college office for new student admissions, class schedules, and
            general inquiries.
          </p>
        </div>
      </section>

      {/* Overlapping Quick Contact Ribbon */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
        <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] shadow-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--cs-border)]">
          <div className="flex items-center gap-3 px-5 py-4 sm:py-5">
            <div className="w-10 h-10 rounded-lg bg-[var(--cs-soft-blue)] text-[var(--cs-brand)] flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--cs-muted)]">Call Campus</div>
              <div className="text-sm font-semibold text-[var(--cs-ink)] truncate tabular-nums">
                {college.phone || "Available at office"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-4 sm:py-5">
            <div className="w-10 h-10 rounded-lg bg-[var(--cs-soft-blue)] text-[var(--cs-brand)] flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--cs-muted)]">Email Office</div>
              <div className="text-sm font-semibold text-[var(--cs-ink)] truncate">
                {college.email || "Walk-in inquiries"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-4 sm:py-5">
            <div className="w-10 h-10 rounded-lg bg-[var(--cs-soft-blue)] text-[var(--cs-brand)] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--cs-muted)]">Academic Year</div>
              <div className="text-sm font-semibold text-[var(--cs-ink)] truncate">
                {college.activeYearLabel || "Open Now"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Campus Details Card */}
          <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 space-y-5 shadow-sm">
            <h2 className="font-serif text-xl font-semibold text-[var(--cs-ink)]">Campus Information</h2>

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
                      className="text-[var(--cs-ink)] font-semibold hover:text-[var(--cs-brand)] transition-colors mt-0.5 inline-block tabular-nums"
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
            <div className="rounded-2xl border border-[var(--cs-border)] border-t-4 border-t-[var(--cs-teal)] bg-[var(--cs-surface)] p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[var(--cs-teal)]" />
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

            <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 space-y-3 shadow-sm">
              <h2 className="text-lg font-bold text-[var(--cs-ink)]">
                Are you a teacher or college administrator?
              </h2>
              <p className="text-xs text-[var(--cs-muted)] leading-relaxed">
                Sign in to the staff portal to manage classes, mark session attendance, or review
                timetables.
              </p>
              <Link
                href={staffPortalUrl}
                className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-[var(--cs-brand)] text-white text-xs font-semibold hover:bg-[var(--cs-brand-hover)] transition-colors"
              >
                <span>Open Staff Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* How to Enrol Steps (Dynamic to College) */}
        <section className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="max-w-2xl space-y-1">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[var(--cs-brand)] bg-[var(--cs-soft-blue)] px-3 py-1 rounded-full">
              Admissions Guide
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--cs-ink)]">
              How to join classes at {college.name}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: "01",
                title: "Choose Your Subjects",
                desc: `Browse our ${college.classes.length} active class${
                  college.classes.length === 1 ? "" : "es"
                } and pick the right grade level and teacher.`,
              },
              {
                step: "02",
                title: "Confirm Weekly Timing",
                desc: "Check the live weekly timetable so your class hours fit cleanly around school and other sessions.",
              },
              {
                step: "03",
                title: "Register at Campus Office",
                desc: `Visit or call ${college.name}${
                  college.phone ? ` (${college.phone})` : ""
                } to complete admission for ${college.activeYearLabel || "the current term"}.`,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] p-5 space-y-2"
              >
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--cs-brand)]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Step {item.step}</span>
                </div>
                <h3 className="font-semibold text-base text-[var(--cs-ink)]">{item.title}</h3>
                <p className="text-xs text-[var(--cs-muted)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/classes"
              className="min-h-[40px] px-4 py-2 inline-flex items-center gap-1.5 rounded-xl bg-[var(--cs-brand)] text-white text-xs font-semibold hover:bg-[var(--cs-brand-hover)] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Browse All Classes</span>
            </Link>
            <Link
              href="/timetable"
              className="min-h-[40px] px-4 py-2 inline-flex items-center gap-1.5 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-ink)] text-xs font-semibold hover:border-[var(--cs-brand)] transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>View Weekly Timetable</span>
            </Link>
          </div>
        </section>
      </div>
    </CollegeSiteShell>
  );
}
