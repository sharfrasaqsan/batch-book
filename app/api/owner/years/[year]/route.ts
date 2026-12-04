import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";

interface RouteParams {
  params: Promise<{ year: string }>;
}

const YearParamSchema = z
  .string()
  .regex(/^\d{4}$/, "Academic year must be a 4-digit number");

const UpdateYearSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  status: z.enum(["active", "archived"]).optional(),
});

const DeleteYearSchema = z.object({
  confirmYear: z.string().trim(),
});

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { year } = await params;

    if (!YearParamSchema.safeParse(year).success) {
      return NextResponse.json({ error: "Invalid academic year." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = UpdateYearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.status !== undefined) {
      updates.finished = parsed.data.status === "archived";
      updates.is_active = parsed.data.status === "active";
    }
    if (parsed.data.name !== undefined && /^\d{4}$/.test(parsed.data.name)) {
      updates.label = parsed.data.name;
    }

    const { data: updated, error } = await supabase
      .from("academic_years")
      .update(updates)
      .eq("college_id", ctx.collegeId)
      .eq("label", year)
      .select("id, label, is_active, finished, created_at")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: `Academic year ${year} not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      status: "ok",
      year: {
        id: updated.label,
        dbId: updated.id,
        name: updated.label,
        status: updated.finished ? "archived" : "active",
        createdAt: updated.created_at,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update academic year." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { year } = await params;

    if (!YearParamSchema.safeParse(year).success) {
      return NextResponse.json({ error: "Invalid academic year." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = DeleteYearSchema.safeParse(body);
    if (!parsed.success || parsed.data.confirmYear !== year) {
      return NextResponse.json(
        { error: `Confirmation text must match "${year}".` },
        { status: 400 }
      );
    }

    const { data: allYears } = await supabase
      .from("academic_years")
      .select("id, label")
      .eq("college_id", ctx.collegeId);

    if (!allYears || allYears.length <= 1) {
      return NextResponse.json(
        { error: "Cannot delete the last remaining academic year." },
        { status: 400 }
      );
    }

    const { error: delErr } = await supabase
      .from("academic_years")
      .delete()
      .eq("college_id", ctx.collegeId)
      .eq("label", year);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    const remaining = allYears.filter((y) => y.label !== year);
    const cookieStore = await cookies();
    if (cookieStore.get(YEAR_COOKIE_NAME)?.value === year && remaining[0]) {
      cookieStore.set(YEAR_COOKIE_NAME, remaining[0].label, {
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
        sameSite: "lax",
      });
    }

    return NextResponse.json({ status: "ok", deletedYear: year });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete academic year." },
      { status: 500 }
    );
  }
}
