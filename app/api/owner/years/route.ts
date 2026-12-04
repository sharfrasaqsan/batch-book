import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logDbQuery } from "@/lib/db";

export const YEAR_COOKIE_NAME = "tcm_year";

const YearCreateSchema = z.object({
  year: z
    .string()
    .regex(/^\d{4}$/, "Academic year must be a 4-digit number (e.g. 2026)"),
});

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    logDbQuery("years:GET", { collegeId: ctx.collegeId });

    const { data: rows, error } = await supabase
      .from("academic_years")
      .select("id, label, is_active, finished, created_at")
      .eq("college_id", ctx.collegeId)
      .order("label", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const years = (rows || []).map((r) => ({
      id: r.label,
      dbId: r.id,
      name: r.label,
      status: r.finished ? "archived" : "active",
      isActive: r.is_active,
      finished: r.finished,
      createdAt: r.created_at,
    }));

    const cookieStore = await cookies();
    let selectedYear = cookieStore.get(YEAR_COOKIE_NAME)?.value;

    if (selectedYear && !years.some((y) => y.id === selectedYear)) {
      selectedYear = undefined;
    }

    if (!selectedYear && years.length > 0) {
      const active = years.find((y) => y.isActive) || years[0];
      const nextYear = active.id;
      selectedYear = nextYear;
      cookieStore.set(YEAR_COOKIE_NAME, nextYear, {
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
        sameSite: "lax",
      });
    }

    return NextResponse.json({
      years,
      selectedYear: selectedYear || null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to retrieve academic years." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json();
    const parsed = YearCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid year format." },
        { status: 400 }
      );
    }

    const { year } = parsed.data;
    const { data: existing } = await supabase
      .from("academic_years")
      .select("id")
      .eq("college_id", ctx.collegeId)
      .eq("label", year)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Academic year ${year} already exists.` },
        { status: 400 }
      );
    }

    const { data: created, error } = await supabase
      .from("academic_years")
      .insert({
        college_id: ctx.collegeId,
        label: year,
        is_active: true,
        finished: false,
      })
      .select("id, label, is_active, finished, created_at")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Failed to create academic year." },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    cookieStore.set(YEAR_COOKIE_NAME, year, {
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
      sameSite: "lax",
    });

    return NextResponse.json({
      status: "ok",
      year: {
        id: created.label,
        dbId: created.id,
        name: created.label,
        status: "active",
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create academic year." },
      { status: 500 }
    );
  }
}
