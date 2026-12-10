import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Calendar } from "lucide-react";
import { loadPublicCollege } from "@/lib/public-college";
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

  return (
    <CollegeSiteShell college={college} activeTab="timetable">
      <section className="cs-page-header text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium text-white">
            <Calendar className="w-3.5 h-3.5" />
            <span>
              Weekly Schedule{college.activeYearLabel ? ` • ${college.activeYearLabel}` : ""}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Class Timetable</h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl">
            Filter by grade, subject, or teacher, and switch between the weekly grid and day list
            view for {college.name}.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <PublicTimetableView slots={college.slots} todayWeekday={college.todayWeekday} />
      </div>
    </CollegeSiteShell>
  );
}
