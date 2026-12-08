import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BookOpen, Building2, Mail, MapPin, Phone, Users } from "lucide-react";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadPublicCollege(slug: string) {
  const admin = createAdminSupabaseClient();
  const { data: college } = await admin
    .from("colleges")
    .select("id, name, slug, address, phone, email, logo_path, status")
    .eq("slug", slug.trim().toLowerCase())
    .eq("status", "active")
    .maybeSingle();

  if (!college) return null;

  const [logoUrl, { data: subjects }, { data: teachers }] = await Promise.all([
    getSignedAssetUrl(admin, college.logo_path),
    admin
      .from("subjects")
      .select("id, name")
      .eq("college_id", college.id)
      .eq("hidden", false)
      .order("name", { ascending: true }),
    admin
      .from("teachers")
      .select("id, full_name, bio, photo_path")
      .eq("college_id", college.id)
      .eq("active", true)
      .order("full_name", { ascending: true }),
  ]);

  const teachersWithPhotos = await Promise.all(
    (teachers || []).map(async (t) => ({
      id: t.id,
      fullName: t.full_name,
      bio: t.bio,
      photoUrl: await getSignedAssetUrl(admin, t.photo_path),
    }))
  );

  return {
    ...college,
    logoUrl,
    subjects: subjects || [],
    teachers: teachersWithPhotos,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college) {
    return { title: "College Not Found" };
  }
  return {
    title: college.name,
    description: `${college.name} — Portal & Academic Information`,
  };
}

export default async function CollegePublicPage({ params }: PageProps) {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);

  if (!college) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            {college.logoUrl ? (
              <img
                src={college.logoUrl}
                alt={college.name}
                className="w-9 h-9 rounded-[6px] object-cover border border-border shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" strokeWidth={1.75} />
              </div>
            )}
            <span className="font-serif font-semibold text-lg text-text-main truncate">
              {college.name}
            </span>
          </Link>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              Portal Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="border-b border-border bg-surface">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-primary-soft text-primary text-xs font-medium">
                Official College Portal
              </span>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold text-text-main tracking-tight">
                {college.name}
              </h1>
              <p className="text-sm sm:text-base text-text-muted leading-relaxed">
                Explore our curriculum subjects, faculty members, and sign in to access the owner or teacher portal.
              </p>

              {(college.address || college.phone || college.email) && (
                <div className="pt-2 flex flex-wrap gap-4 text-xs sm:text-sm text-text-muted">
                  {college.address && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-primary shrink-0" />
                      <span>{college.address}</span>
                    </span>
                  )}
                  {college.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-primary shrink-0" />
                      <span>{college.phone}</span>
                    </span>
                  )}
                  {college.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-primary shrink-0" />
                      <span>{college.email}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="pt-3 flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-[6px] bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
                >
                  Staff &amp; Owner Sign In
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Subjects */}
        {college.subjects.length > 0 && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-b border-border">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-primary" />
              <h2 className="text-lg font-serif font-semibold text-text-main">
                Subjects Offered
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {college.subjects.map((sub) => (
                <span
                  key={sub.id}
                  className="px-3 py-1.5 rounded-[6px] bg-surface border border-border text-xs font-medium text-text-main"
                >
                  {sub.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Faculty */}
        {college.teachers.length > 0 && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="flex items-center gap-2 mb-5">
              <Users className="w-4 h-4 text-primary" />
              <h2 className="text-lg font-serif font-semibold text-text-main">
                Faculty
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {college.teachers.map((t) => (
                <div
                  key={t.id}
                  className="bg-surface border border-border rounded-[6px] p-4 flex items-start gap-3.5"
                >
                  {t.photoUrl ? (
                    <img
                      src={t.photoUrl}
                      alt={t.fullName}
                      className="w-11 h-11 rounded-full object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-primary-soft text-primary font-semibold text-sm flex items-center justify-center shrink-0">
                      {t.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-text-main truncate">
                      {t.fullName}
                    </h3>
                    {t.bio && (
                      <p className="text-xs text-text-muted mt-1 line-clamp-3">
                        {t.bio}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted">
          <span>&copy; {new Date().getFullYear()} {college.name}</span>
          <div className="flex items-center gap-2">
            <span>Powered by</span>
            <Logo variant="lockup" size="xs" />
          </div>
        </div>
      </footer>
    </div>
  );
}
