import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Calendar, Clock } from "lucide-react";
import { loadPublicCollege, WEEKDAY_NAMES } from "@/lib/public-college";
import { CollegeSiteShell } from "@/components/public-college/CollegeSiteShell";
import { PublicTimetableView } from "@/components/public-college/PublicTimetableView";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) return { title: "Timetable Not Found" };
  return {
    title: `Weekly Timetable — ${college.name}`,
    description: `Weekly class timetable for ${college.name}${
      college.activeYearLabel ? ` (${college.activeYearLabel})` : ""
    }.`,
  };
}

export default async function PublicCollegeTimetablePage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) notFound();

  const activeDaysCount = new Set(college.slots.map((s) => s.weekday)).size;
  const todayCount = college.slots.filter((s) => s.weekday === college.todayWeekday).length;
  const scheduledClassesCount = new Set(college.slots.map((s) => s.classId)).size;
  const todayName = WEEKDAY_NAMES[college.todayWeekday] || "Today";

  return (
    <CollegeSiteShell college={college} activeTab="timetable">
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
            <Calendar className="w-3.5 h-3.5" />
            <span>
              Weekly Schedule{college.activeYearLabel ? ` • ${college.activeYearLabel}` : ""}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Class Timetable</h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl">
            Filter by grade, subject, or teacher, and switch between the weekly grid and day list
            view for {college.name}.
          </p>
        </div>
      </section>

      {/* Overlapping Schedule Summary Ribbon */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
        <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] shadow-xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Weekly Time Slots", value: String(college.slots.length), accent: "var(--cs-brand)" },
            { label: "Active Class Days", value: `${activeDaysCount} days`, accent: "var(--cs-violet)" },
            { label: `${todayName} Sessions`, value: String(todayCount), accent: "var(--cs-teal)" },
            { label: "Classes Scheduled", value: String(scheduledClassesCount), accent: "var(--cs-amber)" },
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
        <PublicTimetableView slots={college.slots} todayWeekday={college.todayWeekday} />

        {/* Helpful Info + CTA */}
        <section className="cs-cta rounded-2xl p-7 sm:p-9 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/85">
              <Clock className="w-4 h-4" />
              <span>Live Weekly Schedule</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">
              Looking for fees or teacher details?
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              View monthly class fees and subject teachers, or contact {college.name} directly to reserve a seat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/classes"
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-white text-[var(--cs-brand)] text-xs sm:text-sm font-semibold hover:bg-white/90 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>View Classes &amp; Fees</span>
            </Link>
            <Link
              href="/contact"
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/30 text-white text-xs sm:text-sm font-semibold hover:bg-white/25 transition-colors"
            >
              <span>Contact Campus</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </CollegeSiteShell>
  );
}
