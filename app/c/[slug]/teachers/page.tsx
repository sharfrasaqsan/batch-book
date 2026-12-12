import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Calendar, Users } from "lucide-react";
import { loadPublicCollege } from "@/lib/public-college";
import { CollegeSiteShell } from "@/components/public-college/CollegeSiteShell";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) return { title: "Faculty Not Found" };
  return {
    title: `Faculty Directory — ${college.name}`,
    description: `Meet the teachers and subject specialists at ${college.name}.`,
  };
}

export default async function PublicCollegeTeachersPage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) notFound();

  const classesByTeacherId = new Map<string, typeof college.classes>();
  for (const cls of college.classes) {
    if (!cls.teacherId) continue;
    const arr = classesByTeacherId.get(cls.teacherId) || [];
    arr.push(cls);
    classesByTeacherId.set(cls.teacherId, arr);
  }

  const allSubjects = Array.from(
    new Set(college.teachers.flatMap((t) => t.subjects).filter(Boolean))
  );

  return (
    <CollegeSiteShell college={college} activeTab="teachers">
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
            <Users className="w-3.5 h-3.5" />
            <span>Educators &amp; Specialists</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Faculty Directory</h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl">
            Experienced teachers dedicated to guiding students across every subject at{" "}
            {college.name}.
          </p>
        </div>
      </section>

      {/* Overlapping Faculty Snapshot Ribbon */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
        <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] shadow-xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Active Educators", value: String(college.teachers.length), accent: "var(--cs-brand)" },
            { label: "Subject Departments", value: String(allSubjects.length), accent: "var(--cs-violet)" },
            { label: "Classes Led", value: String(college.classes.length), accent: "var(--cs-teal)" },
            { label: "Academic Term", value: college.activeYearLabel || "Current", accent: "var(--cs-amber)" },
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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Subject Departments Strip */}
        {allSubjects.length > 0 && (
          <section className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 space-y-3 shadow-xs">
            <h2 className="text-sm font-semibold text-[var(--cs-ink)]">
              Teaching Departments at {college.name}
            </h2>
            <div className="flex flex-wrap gap-2">
              {allSubjects.map((sub) => (
                <span
                  key={sub}
                  className="px-3 py-1 rounded-full bg-[var(--cs-soft-violet)] text-[var(--cs-violet)] text-xs font-semibold"
                >
                  {sub}
                </span>
              ))}
            </div>
          </section>
        )}

        {college.teachers.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-10 text-center text-sm text-[var(--cs-muted)]">
            Faculty profiles have not been published yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {college.teachers.map((teacher) => {
              const assignedClasses = classesByTeacherId.get(teacher.id) || [];
              const initials = teacher.name
                .split(" ")
                .slice(0, 2)
                .map((p) => p[0])
                .join("")
                .toUpperCase();

              return (
                <article
                  key={teacher.id}
                  className="group rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div>
                    {/* Large Faculty Portrait Header */}
                    <div className="relative h-52 w-full bg-[var(--cs-bg)] overflow-hidden border-b border-[var(--cs-border)]">
                      {teacher.photoUrl ? (
                        <img
                          src={teacher.photoUrl}
                          alt={teacher.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full cs-avatar text-white flex flex-col items-center justify-center gap-1.5 relative">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-15"
                            style={{
                              backgroundImage:
                                "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
                              backgroundSize: "32px 32px",
                            }}
                          />
                          <span className="relative text-4xl font-bold tracking-tight">
                            {initials}
                          </span>
                          <span className="relative text-[11px] font-medium text-white/80 uppercase tracking-wider">
                            Faculty Member
                          </span>
                        </div>
                      )}
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-xs text-white text-[11px] font-semibold">
                        {assignedClasses.length}{" "}
                        {assignedClasses.length === 1 ? "class" : "classes"}
                      </span>
                    </div>

                    <div className="p-5 space-y-3">
                      <div>
                        <h2 className="font-semibold text-lg text-[var(--cs-ink)] truncate">
                          {teacher.name}
                        </h2>
                        <p className="text-xs font-medium text-[var(--cs-teal)] mt-0.5">
                          {teacher.subjects.length > 0
                            ? teacher.subjects.join(" • ")
                            : "Subject Specialist"}
                        </p>
                      </div>

                      {teacher.subjects.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {teacher.subjects.map((sub) => (
                            <span
                              key={sub}
                              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--cs-soft-violet)] text-[var(--cs-violet)]"
                            >
                              {sub}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="text-xs text-[var(--cs-muted)] leading-relaxed">
                        {teacher.bio || `Subject specialist teaching active classes at ${college.name}.`}
                      </p>
                    </div>
                  </div>

                  {assignedClasses.length > 0 && (
                    <div className="mx-5 mb-5 border-t border-[var(--cs-border)] pt-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cs-muted)]">
                        <BookOpen className="w-3.5 h-3.5 text-[var(--cs-brand)]" />
                        <span>Classes Taught</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {assignedClasses.map((cls) => (
                          <span
                            key={cls.id}
                            className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--cs-soft-blue)] text-[var(--cs-brand)]"
                          >
                            {cls.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom CTA */}
        <section className="cs-cta rounded-2xl p-7 sm:p-9 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-bold">
              Learn with our teachers at {college.name}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Browse available classes by grade or view the live weekly timetable to find a session that fits your schedule.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/classes"
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-white text-[var(--cs-brand)] text-xs sm:text-sm font-semibold hover:bg-white/90 transition-colors"
            >
              <span>Browse Classes</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/timetable"
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/30 text-white text-xs sm:text-sm font-semibold hover:bg-white/25 transition-colors"
            >
              <Calendar className="w-4 h-4" />
              <span>Timetable</span>
            </Link>
          </div>
        </section>
      </div>
    </CollegeSiteShell>
  );
}
