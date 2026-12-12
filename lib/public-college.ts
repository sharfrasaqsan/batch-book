import { cache } from "react";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";
import { getTeacherSubjectsMap } from "@/lib/db/teacher-subjects";
import {
  buildThemeFromRgb,
  extractCollegeThemeFromLogoBytes,
  type CollegeThemePalette,
} from "@/lib/logo-theme";

export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const WEEKDAY_NAMES: Record<number, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export interface PublicCollegeClass {
  id: string;
  name: string;
  grade: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  monthlyFee: number | null;
  requiredSessionsPerMonth: number | null;
}

export interface PublicCollegeSlot {
  id: string;
  classId: string;
  className: string;
  grade: string;
  subject: string;
  teacherName: string;
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface PublicCollegeTeacher {
  id: string;
  name: string;
  bio: string;
  photoUrl: string | null;
  subjects: string[];
}

export interface PublicCollegeData {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
  todayWeekday: number;
  logoUrl: string | null;
  theme: CollegeThemePalette;
  activeYearLabel: string | null;
  classes: PublicCollegeClass[];
  slots: PublicCollegeSlot[];
  teachers: PublicCollegeTeacher[];
}

function getTodayInTimezone(tz: string): { todayStr: string; todayWeekday: number } {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const shortDay = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
  }).format(now);
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return { todayStr, todayWeekday: dayMap[shortDay] ?? now.getDay() };
}

export const loadPublicCollege = cache(async function loadPublicCollege(
  slug: string
): Promise<PublicCollegeData | null> {
  const admin = createAdminSupabaseClient();
  const { data: college, error } = await admin
    .from("colleges")
    .select("id, name, slug, address, phone, email, timezone, logo_path, status, public_site_enabled")
    .eq("slug", slug.trim().toLowerCase())
    .maybeSingle();

  if (error || !college || college.status !== "active" || !college.public_site_enabled) {
    return null;
  }

  const tz = college.timezone || "Asia/Colombo";
  const { todayStr, todayWeekday } = getTodayInTimezone(tz);

  const [logoUrl, logoTheme, { data: activeYear }, { data: teachersRows }, subjectsMap] = await Promise.all([
    getSignedAssetUrl(admin, college.logo_path),
    (async (): Promise<CollegeThemePalette> => {
      if (!college.logo_path) return buildThemeFromRgb(null, "default");
      try {
        const { data: blob } = await admin.storage
          .from("college-assets")
          .download(college.logo_path);
        if (!blob) return buildThemeFromRgb(null, "default");
        const arrBuf = await blob.arrayBuffer();
        return extractCollegeThemeFromLogoBytes(
          Buffer.from(arrBuf),
          blob.type || college.logo_path
        );
      } catch {
        return buildThemeFromRgb(null, "default");
      }
    })(),
    admin
      .from("academic_years")
      .select("id, label")
      .eq("college_id", college.id)
      .eq("is_active", true)
      .maybeSingle(),
    admin
      .from("teachers")
      .select("id, full_name, bio, photo_path")
      .eq("college_id", college.id)
      .eq("active", true)
      .order("full_name", { ascending: true }),
    getTeacherSubjectsMap(admin, college.id),
  ]);

  let targetYear = activeYear;
  if (!targetYear?.id) {
    const { data: latestYear } = await admin
      .from("academic_years")
      .select("id, label")
      .eq("college_id", college.id)
      .order("label", { ascending: false })
      .limit(1)
      .maybeSingle();
    targetYear = latestYear;
  }

  let classRows: any[] = [];
  let slotRows: any[] = [];
  let termRows: any[] = [];

  if (targetYear?.id) {
    const [{ data: clsData }, { data: slData }, { data: tmData }] = await Promise.all([
      admin
        .from("classes")
        .select("id, name, teacher_id, grades(name), subjects(name), teachers(full_name)")
        .eq("college_id", college.id)
        .eq("year_id", targetYear.id)
        .order("name", { ascending: true }),
      admin
        .from("slots")
        .select(
          "id, class_id, weekday, start_time, end_time, valid_to, classes!inner(id, name, year_id, grades(name), subjects(name), teachers(full_name))"
        )
        .eq("college_id", college.id)
        .eq("classes.year_id", targetYear.id)
        .order("start_time", { ascending: true }),
      admin
        .from("class_terms")
        .select("class_id, effective_from, monthly_fee, required_sessions")
        .eq("college_id", college.id)
        .order("effective_from", { ascending: false }),
    ]);
    classRows = clsData || [];
    slotRows = (slData || []).filter((s: any) => !s.valid_to || String(s.valid_to) >= todayStr);
    termRows = tmData || [];
  }

  const latestTermByClass = new Map<string, { monthlyFee: number | null; requiredSessions: number | null }>();
  for (const t of termRows) {
    if (!latestTermByClass.has(t.class_id)) {
      latestTermByClass.set(t.class_id, {
        monthlyFee: t.monthly_fee != null ? Number(t.monthly_fee) : null,
        requiredSessions: t.required_sessions != null ? Number(t.required_sessions) : null,
      });
    }
  }

  const teachersWithPhotos = await Promise.all(
    (teachersRows || []).map(async (t: any) => ({
      id: t.id,
      name: t.full_name,
      bio: t.bio || "",
      photoUrl: await getSignedAssetUrl(admin, t.photo_path),
      subjects: subjectsMap.get(t.id) || [],
    }))
  );

  return {
    id: college.id,
    name: college.name,
    slug: college.slug,
    address: college.address || "",
    phone: college.phone || "",
    email: college.email || "",
    timezone: tz,
    todayWeekday,
    logoUrl,
    theme: logoTheme,
    activeYearLabel: targetYear?.label ?? null,
    classes: classRows.map((c: any) => {
      const term = latestTermByClass.get(c.id);
      return {
        id: c.id,
        name: c.name,
        grade: c.grades?.name || "",
        subject: c.subjects?.name || "",
        teacherId: c.teacher_id || "",
        teacherName: c.teachers?.full_name || "",
        monthlyFee: term?.monthlyFee ?? null,
        requiredSessionsPerMonth: term?.requiredSessions ?? null,
      };
    }),
    slots: slotRows.map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      className: s.classes?.name || "",
      grade: s.classes?.grades?.name || "",
      subject: s.classes?.subjects?.name || "",
      teacherName: s.classes?.teachers?.full_name || "",
      weekday: Number(s.weekday),
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
    })),
    teachers: teachersWithPhotos,
  };
});
