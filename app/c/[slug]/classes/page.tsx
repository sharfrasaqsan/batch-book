import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, Clock, User } from "lucide-react";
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
  for (const cls of college.classes) {
    const key = cls.grade || "General";
    const arr = classesByGrade.get(key) || [];
    arr.push(cls);
    classesByGrade.set(key, arr);
  }

  return (
    <CollegeSiteShell college={college} activeTab="classes">
      <section className="cs-page-header text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium text-white">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              Academic Programs{college.activeYearLabel ? ` • ${college.activeYearLabel}` : ""}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Classes &amp; Subjects
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl">
            All active classes offered at {college.name}, grouped by grade with assigned faculty,
            monthly fee details, and weekly session times.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {college.classes.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-10 text-center text-sm text-[var(--cs-muted)]">
            No classes have been published for the active academic year yet.
          </div>
        ) : (
          <div className="space-y-10">
            {Array.from(classesByGrade.entries()).map(([gradeLabel, classes]) => (
              <section key={gradeLabel} className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--cs-border)] pb-2.5">
                  <h2 className="text-xl font-bold text-[var(--cs-ink)]">{gradeLabel}</h2>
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
                        className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--cs-brand)] transition-colors"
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
      </div>
    </CollegeSiteShell>
  );
}
