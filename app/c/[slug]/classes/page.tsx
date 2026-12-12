import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Calendar, Clock, GraduationCap, User } from "lucide-react";
import { loadPublicCollege, WEEKDAY_NAMES } from "@/lib/public-college";
import { formatTimeDisplay } from "@/lib/dates";
import { CollegeSiteShell } from "@/components/public-college/CollegeSiteShell";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) return { title: "Classes Not Found" };
  return {
    title: `Classes & Subjects — ${college.name}`,
    description: `Browse all classes, grades, and subjects offered at ${college.name}.`,
  };
}

export default async function PublicCollegeClassesPage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) notFound();

  const slotsByClassId = new Map<string, typeof college.slots>();
  for (const slot of college.slots) {
    const arr = slotsByClassId.get(slot.classId) || [];
    arr.push(slot);
    slotsByClassId.set(slot.classId, arr);
  }

  const classesByGrade = new Map<string, typeof college.classes>();
  const subjectCounts = new Map<string, number>();
  const fees: number[] = [];

  for (const cls of college.classes) {
    const key = cls.grade || "General";
    const arr = classesByGrade.get(key) || [];
    arr.push(cls);
    classesByGrade.set(key, arr);

    if (cls.subject) {
      subjectCounts.set(cls.subject, (subjectCounts.get(cls.subject) || 0) + 1);
    }
    if (cls.monthlyFee != null && cls.monthlyFee > 0) {
      fees.push(cls.monthlyFee);
    }
  }

  const minFee = fees.length > 0 ? Math.min(...fees) : null;
  const maxFee = fees.length > 0 ? Math.max(...fees) : null;
  const feeRangeLabel =
    minFee !== null && maxFee !== null
      ? minFee === maxFee
        ? `LKR ${minFee.toLocaleString("en-LK")}`
        : `LKR ${minFee.toLocaleString("en-LK")} – ${maxFee.toLocaleString("en-LK")}`
      : "At Office";

  return (
    <CollegeSiteShell college={college} activeTab="classes">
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
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              Academic Programs{college.activeYearLabel ? ` • ${college.activeYearLabel}` : ""}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Classes &amp; Subjects
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl">
            All active classes offered at {college.name}, grouped by grade with assigned faculty,
            monthly fee details, and weekly session times.
          </p>
        </div>
      </section>

      {/* Overlapping Program Summary Ribbon */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
        <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] shadow-xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Active Classes", value: String(college.classes.length), accent: "var(--cs-brand)" },
            { label: "Subjects Offered", value: String(subjectCounts.size), accent: "var(--cs-violet)" },
            { label: "Grade Levels", value: String(classesByGrade.size), accent: "var(--cs-teal)" },
            { label: "Monthly Fee Range", value: feeRangeLabel, accent: "var(--cs-amber)" },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-3 px-1">
              <span
                aria-hidden="true"
                className="w-1.5 h-9 rounded-full shrink-0"
                style={{ backgroundColor: stat.accent }}
              />
              <div className="min-w-0">
                <div className="text-lg sm:text-xl font-bold text-[var(--cs-ink)] tabular-nums truncate">
                  {stat.value}
                </div>
                <div className="text-xs text-[var(--cs-muted)]">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* Subject Overview Pills */}
        {subjectCounts.size > 0 && (
          <section className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--cs-ink)]">
                Subjects Covered at {college.name}
              </h2>
              <Link
                href="/timetable"
                className="text-xs font-semibold text-[var(--cs-brand)] hover:underline inline-flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>View Weekly Timetable</span>
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from(subjectCounts.entries()).map(([subject, count]) => (
                <span
                  key={subject}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--cs-soft-blue)] text-[var(--cs-brand)] text-xs font-semibold"
                >
                  <span>{subject}</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-[var(--cs-surface)] text-[10px] tabular-nums">
                    {count}
                  </span>
                </span>
              ))}
            </div>
          </section>
        )}

        {college.classes.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-10 text-center text-sm text-[var(--cs-muted)]">
            No classes have been published for the active academic year yet.
          </div>
        ) : (
          <div className="space-y-10">
            {Array.from(classesByGrade.entries()).map(([gradeLabel, classes]) => (
              <section key={gradeLabel} className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--cs-border)] pb-2.5">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-[var(--cs-brand)]" />
                    <h2 className="text-xl font-bold text-[var(--cs-ink)]">{gradeLabel}</h2>
                  </div>
                  <span className="text-xs font-semibold text-[var(--cs-violet)] bg-[var(--cs-soft-violet)] px-2.5 py-0.5 rounded-full">
                    {classes.length} {classes.length === 1 ? "class" : "classes"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {classes.map((cls) => {
                    const classSlots = slotsByClassId.get(cls.id) || [];
                    return (
                      <div
                        key={cls.id}
                        className="rounded-2xl border border-[var(--cs-border)] border-t-4 border-t-[var(--cs-brand)] bg-[var(--cs-surface)] p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {cls.subject ? (
                              <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--cs-soft-blue)] text-[var(--cs-brand)]">
                                {cls.subject}
                              </span>
                            ) : (
                              <span />
                            )}
                            {cls.monthlyFee != null && cls.monthlyFee > 0 && (
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--cs-soft-teal)] text-[var(--cs-teal)] tabular-nums">
                                LKR {cls.monthlyFee.toLocaleString("en-LK")}/mo
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-base text-[var(--cs-ink)]">
                            {cls.name}
                          </h3>
                          {cls.teacherName && (
                            <p className="text-xs text-[var(--cs-muted)] inline-flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-[var(--cs-teal)]" />
                              <span>{cls.teacherName}</span>
                            </p>
                          )}
                          {cls.requiredSessionsPerMonth != null && cls.requiredSessionsPerMonth > 0 && (
                            <p className="text-[11px] text-[var(--cs-muted)]">
                              {cls.requiredSessionsPerMonth} scheduled sessions / month
                            </p>
                          )}
                        </div>

                        {classSlots.length > 0 && (
                          <div className="border-t border-[var(--cs-border)] pt-3 space-y-1.5">
                            {classSlots.map((slot) => (
                              <div
                                key={slot.id}
                                className="flex items-center justify-between text-xs text-[var(--cs-muted)]"
                              >
                                <span className="font-medium text-[var(--cs-ink)]">
                                  {WEEKDAY_NAMES[slot.weekday]}
                                </span>
                                <span className="inline-flex items-center gap-1 tabular-nums text-[var(--cs-brand)] font-medium">
                                  <Clock className="w-3 h-3" />
                                  {formatTimeDisplay(slot.startTime)} –{" "}
                                  {formatTimeDisplay(slot.endTime)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Bottom Enrolment CTA */}
        <section className="cs-cta rounded-2xl p-7 sm:p-9 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-bold">
              Interested in enrolling at {college.name}?
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Check exact weekly class times or reach out to our campus office for seat availability and registration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/contact"
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-white text-[var(--cs-brand)] text-xs sm:text-sm font-semibold hover:bg-white/90 transition-colors"
            >
              <span>Contact Admissions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/timetable"
              className="min-h-[42px] px-5 py-2 inline-flex items-center rounded-xl bg-white/15 border border-white/30 text-white text-xs sm:text-sm font-semibold hover:bg-white/25 transition-colors"
            >
              Weekly Timetable
            </Link>
          </div>
        </section>
      </div>
    </CollegeSiteShell>
  );
}
