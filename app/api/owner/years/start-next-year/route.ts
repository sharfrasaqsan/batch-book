import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { YEAR_COOKIE_NAME } from "../route";

const StartNextYearSchema = z.object({
  fromYear: z.string().regex(/^\d{4}$/, "Source year must be a 4-digit number"),
  toYear: z.string().regex(/^\d{4}$/, "Target year must be a 4-digit number").optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = StartNextYearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid academic year specified for promotion." },
        { status: 400 }
      );
    }

    const { fromYear, toYear } = parsed.data;
    if (toYear && parseInt(toYear, 10) !== parseInt(fromYear, 10) + 1) {
      return NextResponse.json(
        { error: `Target year (${toYear}) must follow source year (${fromYear}) directly.` },
        { status: 400 }
      );
    }

    const { data: fromRow, error: findErr } = await supabase
      .from("academic_years")
      .select("id, label")
      .eq("college_id", ctx.collegeId)
      .eq("label", fromYear)
      .maybeSingle();

    if (findErr || !fromRow) {
      return NextResponse.json(
        { error: `Source academic year ${fromYear} does not exist.` },
        { status: 404 }
      );
    }

    const { data: rpcResult, error: rpcErr } = await supabase.rpc("start_next_year", {
      p_college_id: ctx.collegeId,
      p_from_year: fromRow.id,
    });

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    const nextLabel = rpcResult?.to_year_label || String(parseInt(fromYear, 10) + 1);
    const cookieStore = await cookies();
    cookieStore.set(YEAR_COOKIE_NAME, nextLabel, {
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
      sameSite: "lax",
    });

    return NextResponse.json({
      status: "ok",
      fromYear,
      toYear: nextLabel,
      promotedCount: rpcResult?.promoted_count ?? 0,
      finishedCount: rpcResult?.finished_count ?? 0,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to promote academic year." },
      { status: 500 }
    );
  }
}
