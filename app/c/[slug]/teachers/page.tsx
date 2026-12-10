import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, Users } from "lucide-react";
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

  return (
    <CollegeSiteShell college={college} activeTab="teachers">
      <section className="cs-page-header text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium text-white">
            <Users className="w-3.5 h-3.5" />
            <span>Educators &amp; Specialists</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Faculty Directory</h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl">
            Experienced teachers dedicated to guiding students across every subject at{" "}
            {college.name}.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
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
                  className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--cs-brand)] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {teacher.photoUrl ? (
                        <img
                          src={teacher.photoUrl}
                          alt={teacher.name}
                          className="w-12 h-12 rounded-full object-cover border border-[var(--cs-border)] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full cs-avatar text-white flex items-center justify-center text-sm font-bold shrink-0">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="font-semibold text-base text-[var(--cs-ink)] truncate">
                          {teacher.name}
                        </h2>
                        <p className="text-xs font-medium text-[var(--cs-teal)]">
                          {assignedClasses.length}{" "}
                          {assignedClasses.length === 1 ? "active class" : "active classes"}
                        </p>
                      </div>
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
                      {teacher.bio || "Subject specialist teaching active classes at the college."}
                    </p>
                  </div>

                  {assignedClasses.length > 0 && (
                    <div className="border-t border-[var(--cs-border)] pt-3 space-y-2">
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
      </div>
    </CollegeSiteShell>
  );
}
