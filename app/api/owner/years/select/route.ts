import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { YEAR_COOKIE_NAME } from "../route";

const SelectYearSchema = z.object({
  year: z.string().regex(/^\d{4}$/, "Academic year must be 4 digits"),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = SelectYearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid academic year" }, { status: 400 });
    }

    const { year } = parsed.data;
    const { data: target, error: findErr } = await supabase
      .from("academic_years")
      .select("id, label")
      .eq("college_id", ctx.collegeId)
      .eq("label", year)
      .maybeSingle();

    if (findErr || !target) {
      return NextResponse.json(
        { error: `Academic year ${year} not found for this college.` },
        { status: 404 }
      );
    }

    await supabase
      .from("academic_years")
      .update({ is_active: false })
      .eq("college_id", ctx.collegeId)
      .neq("id", target.id);

    await supabase
      .from("academic_years")
      .update({ is_active: true })
      .eq("college_id", ctx.collegeId)
      .eq("id", target.id);

    const cookieStore = await cookies();
    cookieStore.set(YEAR_COOKIE_NAME, year, {
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
      sameSite: "lax",
    });

    return NextResponse.json({ status: "ok", selectedYear: year });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to set active academic year" },
      { status: 500 }
    );
  }
}
