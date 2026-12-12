import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  GraduationCap,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { loadPublicCollege } from "@/lib/public-college";
import { CollegeSiteShell } from "@/components/public-college/CollegeSiteShell";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) return { title: "College Not Found" };

  const description = `${college.name} — official academic website for programs, weekly timetables, faculty, and admissions${
    college.activeYearLabel ? ` (${college.activeYearLabel})` : ""
  }.`;

  return {
    title: college.name,
    description,
    openGraph: { title: college.name, description, type: "website" },
  };
}

export default async function PublicCollegeHomePage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) notFound();

  const distinctSubjects = new Set(college.classes.map((c) => c.subject).filter(Boolean)).size;
  const distinctGrades = new Set(college.classes.map((c) => c.grade).filter(Boolean)).size;

  const pillars = [
    {
      title: "Focused Subject Mastery",
      description:
        "Clear syllabus pacing, exam-focused revision, and structured class notes tailored for every grade.",
      icon: BookOpen,
      bgVar: "var(--cs-soft-blue)",
      fgVar: "var(--cs-brand)",
    },
    {
      title: "Dedicated Educators",
      description:
        "Learn directly from experienced teachers committed to student confidence, clarity, and measurable progress.",
      icon: Users,
      bgVar: "var(--cs-soft-violet)",
      fgVar: "var(--cs-violet)",
    },
    {
      title: "Consistent Weekly Rhythm",
      description:
        "Published weekly timetables and organized make-up sessions keep every student on track all year.",
      icon: Calendar,
      bgVar: "var(--cs-soft-teal)",
      fgVar: "var(--cs-teal)",
    },
    {
      title: "Parent & Student Clarity",
      description:
        "Transparent schedules, clear academic calendars, and accessible campus support whenever you need it.",
      icon: Award,
      bgVar: "var(--cs-soft-amber)",
      fgVar: "var(--cs-amber)",
    },
  ];

  const portalSections = [
    {
      title: "Weekly Timetable",
      description:
        "Check day-by-day session timings, room schedules, and class hours for the current term.",
      href: "/timetable",
      cta: "Open Timetable",
      icon: Calendar,
      bgVar: "var(--cs-soft-blue)",
      fgVar: "var(--cs-brand)",
    },
    {
      title: "Classes & Subjects",
      description: `Browse ${college.classes.length} active class${
        college.classes.length === 1 ? "" : "es"
      } organized by grade level and subject track.`,
      href: "/classes",
      cta: "Browse Classes",
      icon: BookOpen,
      bgVar: "var(--cs-soft-violet)",
      fgVar: "var(--cs-violet)",
    },
    {
      title: "Faculty Directory",
      description: `Meet our ${college.teachers.length} active educator${
        college.teachers.length === 1 ? "" : "s"
      } and see the subjects they lead.`,
      href: "/teachers",
      cta: "Meet Faculty",
      icon: GraduationCap,
      bgVar: "var(--cs-soft-teal)",
      fgVar: "var(--cs-teal)",
    },
    {
      title: "Campus & Contact",
      description:
        "Find our campus address, office phone, operating days, and admissions inquiry details.",
      href: "/contact",
      cta: "Contact Us",
      icon: MapPin,
      bgVar: "var(--cs-soft-rose)",
      fgVar: "var(--cs-rose)",
    },
  ];

  return (
    <CollegeSiteShell college={college} activeTab="home">
      {/* Vibrant Gradient Hero */}
      <section className="cs-hero text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-20 sm:pt-20 sm:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur border border-white/25 text-xs font-medium text-white">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {college.activeYearLabel
                  ? `Academic Year ${college.activeYearLabel} Open`
                  : "Excellence in Guided Learning"}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12]">
              Empowering Students at {college.name}
            </h1>

            <p className="text-base sm:text-lg text-white/85 max-w-2xl leading-relaxed">
              Structured tutorial programs, dedicated subject specialists, and a clear weekly
              learning environment built to help every student achieve their best.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/classes"
                className="min-h-[46px] px-6 py-2.5 inline-flex items-center gap-2 rounded-xl bg-white text-[var(--cs-brand)] text-sm font-semibold hover:bg-white/90 transition-colors shadow-sm"
              >
                <BookOpen className="w-4 h-4" />
                <span>Explore Classes</span>
              </Link>
              <Link
                href="/timetable"
                className="min-h-[46px] px-6 py-2.5 inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors backdrop-blur"
              >
                <Calendar className="w-4 h-4" />
                <span>View Timetable</span>
              </Link>
            </div>
          </div>

          {/* Glassmorphic Academic Snapshot */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/25 p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  Campus At A Glance
                </span>
                <Compass className="w-4 h-4 text-white/80" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                  <p className="text-xs text-white/75">Active Classes</p>
                  <p className="text-2xl font-bold mt-1 tabular-nums">{college.classes.length}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                  <p className="text-xs text-white/75">Subjects</p>
                  <p className="text-2xl font-bold mt-1 tabular-nums">{distinctSubjects}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                  <p className="text-xs text-white/75">Grade Levels</p>
                  <p className="text-2xl font-bold mt-1 tabular-nums">{distinctGrades}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                  <p className="text-xs text-white/75">Faculty</p>
                  <p className="text-2xl font-bold mt-1 tabular-nums">{college.teachers.length}</p>
                </div>
              </div>

              <div className="pt-1 flex items-center gap-2 text-xs text-white/85">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Updated weekly schedule &amp; faculty directory online</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Floating Campus Ribbon */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20">
        <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] shadow-xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Active Classes", value: college.classes.length, accent: "var(--cs-brand)" },
            { label: "Subjects Taught", value: distinctSubjects, accent: "var(--cs-violet)" },
            { label: "Grade Levels", value: distinctGrades, accent: "var(--cs-teal)" },
            { label: "Faculty Members", value: college.teachers.length, accent: "var(--cs-amber)" },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-3 px-2">
              <span
                aria-hidden="true"
                className="w-1.5 h-10 rounded-full shrink-0"
                style={{ backgroundColor: stat.accent }}
              />
              <div>
                <div className="text-xl sm:text-2xl font-bold text-[var(--cs-ink)] tabular-nums leading-none">
                  {stat.value}
                </div>
                <div className="text-xs text-[var(--cs-muted)] mt-1">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-16">
        {/* Why Students Choose Us */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[var(--cs-brand)] bg-[var(--cs-soft-blue)] px-3 py-1 rounded-full">
              Our Approach
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--cs-ink)]">
              Why Students Choose {college.name}
            </h2>
            <p className="text-sm text-[var(--cs-muted)]">
              Everything we do is structured around clarity, steady progress, and strong mentorship.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[var(--cs-border)] border-t-4 bg-[var(--cs-surface)] p-5 sm:p-6 space-y-3 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200"
                  style={{ borderTopColor: item.fgVar }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: item.bgVar, color: item.fgVar }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-base text-[var(--cs-ink)]">{item.title}</h3>
                  <p className="text-xs text-[var(--cs-muted)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Explore Dedicated Pages (No duplicated data) */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[var(--cs-violet)] bg-[var(--cs-soft-violet)] px-3 py-1 rounded-full">
                Campus Portal
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--cs-ink)]">
                Explore {college.name}
              </h2>
            </div>
            <p className="text-sm text-[var(--cs-muted)]">
              Jump directly to timetables, classes, teachers, or campus details.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {portalSections.map((sec) => {
              const Icon = sec.icon;
              return (
                <Link
                  key={sec.href}
                  href={sec.href}
                  className="group rounded-2xl border border-[var(--cs-border)] border-l-4 bg-[var(--cs-surface)] p-6 flex items-start gap-4 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                  style={{ borderLeftColor: sec.fgVar }}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: sec.bgVar, color: sec.fgVar }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h3 className="font-semibold text-lg text-[var(--cs-ink)] group-hover:text-[var(--cs-brand)] transition-colors">
                      {sec.title}
                    </h3>
                    <p className="text-sm text-[var(--cs-muted)] leading-relaxed">
                      {sec.description}
                    </p>
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold pt-1"
                      style={{ color: sec.fgVar }}
                    >
                      <span>{sec.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Bottom Colourful CTA Banner */}
        <section className="cs-cta rounded-2xl p-8 sm:p-10 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold">
              Ready to join {college.name}?
            </h2>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              Check our weekly timetable or contact the campus office for admissions, class
              availability, and enrollment guidance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/contact"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 rounded-xl bg-white text-[var(--cs-brand)] text-sm font-semibold hover:bg-white/90 transition-colors"
            >
              <span>Contact Campus</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/timetable"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors"
            >
              <span>View Schedule</span>
            </Link>
          </div>
        </section>
      </div>
    </CollegeSiteShell>
  );
}
