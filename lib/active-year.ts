import { NextRequest, NextResponse } from "next/server.js";
import { YEAR_COOKIE_NAME } from "./academic-year.ts";
import { adminDb } from "./firebase-admin.ts";
import { getServerCache, setServerCache } from "./server-cache.ts";

const ACTIVE_YEAR_CACHE_KEY = "system:active_academic_year";
const ACTIVE_YEAR_TTL_MS = 5 * 60 * 1000;

export class NoActiveYearError extends Error {
  status = 400;
  constructor(message = "No active academic year found. Please create or select an academic year first.") {
    super(message);
    this.name = "NoActiveYearError";
  }
}

export interface ActiveYearDeps {
  fetchActiveYearFromDb?: () => Promise<string | null>;
}

async function defaultFetchActiveYearFromDb(): Promise<string | null> {
  const academicSnap = await adminDb.collection("settings").doc("academic").get();
  const academicData = academicSnap.exists ? academicSnap.data() : null;
  if (academicData?.activeYear && /^\d{4}$/.test(academicData.activeYear)) {
    return academicData.activeYear;
  }
  const yearsSnap = await adminDb.collection("years").where("status", "==", "active").get();
  if (!yearsSnap.empty) {
    const sorted = [...yearsSnap.docs].sort((a, b) => b.id.localeCompare(a.id));
    if (/^\d{4}$/.test(sorted[0].id)) {
      return sorted[0].id;
    }
  }
  return null;
}

/**
 * Resolves the active academic year ID.
 * Uses the explicit/cookie value if valid; otherwise checks settings/academic and active years (cached 5m).
 * Never defaults to a literal year — throws NoActiveYearError if none exists.
 */
export async function resolveActiveYearId(
  preferredYear?: string | null,
  deps?: ActiveYearDeps
): Promise<string> {
  if (preferredYear && /^\d{4}$/.test(preferredYear)) {
    return preferredYear;
  }

  if (!deps?.fetchActiveYearFromDb) {
    const cached = getServerCache<string>(ACTIVE_YEAR_CACHE_KEY);
    if (cached && /^\d{4}$/.test(cached)) {
      return cached;
    }
  }

  const dbFetcher = deps?.fetchActiveYearFromDb ?? defaultFetchActiveYearFromDb;
  const activeYear = await dbFetcher();
  if (!activeYear || !/^\d{4}$/.test(activeYear)) {
    throw new NoActiveYearError();
  }

  if (!deps?.fetchActiveYearFromDb) {
    setServerCache(ACTIVE_YEAR_CACHE_KEY, activeYear, ACTIVE_YEAR_TTL_MS);
  }
  return activeYear;
}

/**
 * Resolves the active academic year from an incoming NextRequest:
 * 1. Explicit yearId (e.g. from request body) or URL query ?yearId=YYYY
 * 2. Cookie `tcm_year`
 * 3. Active year marked in Firestore (`settings/academic` or `years` with status == "active")
 * Returns a clear 400 errorResponse if none exists. Never defaults to a literal year.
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
    const yearId = await resolveActiveYearId(preferred, deps);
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
