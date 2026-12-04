import { NextRequest, NextResponse } from "next/server.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { YEAR_COOKIE_NAME } from "./academic-year.ts";
import { createServerSupabaseClient } from "./supabase/server.ts";
import { requireCollegeRole } from "./auth.ts";
import { logDbQuery } from "./db/index.ts";

export class NoActiveYearError extends Error {
  status = 400;
  constructor(
    message = "No active academic year found. Please create or select an academic year first."
  ) {
    super(message);
    this.name = "NoActiveYearError";
  }
}

export interface ActiveYearDeps {
  fetchActiveYearFromDb?: () => Promise<string | null>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves the active academic year label (YYYY) for a college via plain indexed Postgres query.
 */
export async function fetchActiveYearLabelForCollege(
  supabase: SupabaseClient,
  collegeId: string
): Promise<string | null> {
  logDbQuery("academic_years:active", { collegeId });
  const { data: activeRows } = await supabase
    .from("academic_years")
    .select("id, label, is_active")
    .eq("college_id", collegeId)
    .eq("is_active", true)
    .order("label", { ascending: false })
    .limit(1);

  if (activeRows && activeRows.length > 0 && /^\d{4}$/.test(activeRows[0].label)) {
    return activeRows[0].label;
  }

  const { data: anyRows } = await supabase
    .from("academic_years")
    .select("id, label")
    .eq("college_id", collegeId)
    .eq("finished", false)
    .order("label", { ascending: false })
    .limit(1);

  if (anyRows && anyRows.length > 0 && /^\d{4}$/.test(anyRows[0].label)) {
    return anyRows[0].label;
  }

  return null;
}

/**
 * Resolves both the academic_years.id (UUID) and label (YYYY) for a college.
 */
export async function resolveCollegeYearRecord(
  supabase: SupabaseClient,
  collegeId: string,
  preferred?: string | null
): Promise<{ id: string; label: string } | null> {
  logDbQuery("academic_years:resolve", { collegeId, preferred });

  if (preferred) {
    const col = UUID_REGEX.test(preferred) ? "id" : "label";
    const { data } = await supabase
      .from("academic_years")
      .select("id, label")
      .eq("college_id", collegeId)
      .eq(col, preferred)
      .maybeSingle();
    if (data) return data;
  }

  const { data: active } = await supabase
    .from("academic_years")
    .select("id, label")
    .eq("college_id", collegeId)
    .eq("is_active", true)
    .order("label", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (active) return active;

  const { data: latest } = await supabase
    .from("academic_years")
    .select("id, label")
    .eq("college_id", collegeId)
    .order("label", { ascending: false })
    .limit(1)
    .maybeSingle();

  return latest ?? null;
}

/**
 * Resolves the active academic year ID (4-digit year string).
 * Uses explicit/cookie value if valid; otherwise calls DB fetcher.
 * Never defaults to a literal year — throws NoActiveYearError if none exists.
 */
export async function resolveActiveYearId(
  preferredYear?: string | null,
  deps?: ActiveYearDeps
): Promise<string> {
  if (preferredYear && /^\d{4}$/.test(preferredYear)) {
    return preferredYear;
  }

  const activeYear = deps?.fetchActiveYearFromDb
    ? await deps.fetchActiveYearFromDb()
    : null;

  if (!activeYear || !/^\d{4}$/.test(activeYear)) {
    throw new NoActiveYearError();
  }

  return activeYear;
}

/**
 * Resolves the active academic year from an incoming NextRequest:
 * 1. Explicit yearId (body or query ?yearId=YYYY)
 * 2. Cookie `tcm_year`
 * 3. Active year in Supabase `academic_years` for the caller's college
 * Never defaults to a literal year.
 */
export async function getActiveYearId(
  request: NextRequest,
  bodyYearId?: string | null,
  deps?: ActiveYearDeps
): Promise<
  | { yearId: string; errorResponse?: undefined }
  | { yearId?: undefined; errorResponse: NextResponse }
> {
  try {
    const { searchParams } = new URL(request.url);
    const queryYear = searchParams.get("yearId");
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const preferred = bodyYearId || queryYear || cookieYear;

    if (deps?.fetchActiveYearFromDb) {
      const yearId = await resolveActiveYearId(preferred, deps);
      return { yearId };
    }

    if (preferred && /^\d{4}$/.test(preferred)) {
      return { yearId: preferred };
    }

    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();
    const yearId = await resolveActiveYearId(preferred, {
      fetchActiveYearFromDb: () =>
        fetchActiveYearLabelForCollege(supabase, ctx.collegeId),
    });
    return { yearId };
  } catch (err) {
    if (err instanceof NoActiveYearError) {
      return {
        errorResponse: NextResponse.json({ error: err.message }, { status: 400 }),
      };
    }
    return {
      errorResponse: NextResponse.json(
        { error: "Unable to resolve active academic year." },
        { status: 400 }
      ),
    };
  }
}
