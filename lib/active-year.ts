import { adminDb } from "@/lib/firebase-admin";
import { getServerCache, setServerCache } from "@/lib/server-cache";

const ACTIVE_YEAR_CACHE_KEY = "system:active_academic_year";
const ACTIVE_YEAR_TTL_MS = 5 * 60 * 1000;

/**
 * Resolves the active academic year ID.
 * Uses the cookie value if valid; otherwise checks settings/academic and active years (cached 5m).
 */
export async function resolveActiveYearId(cookieYear?: string | null): Promise<string> {
  if (cookieYear && /^\d{4}$/.test(cookieYear)) {
    return cookieYear;
  }

  const cached = getServerCache<string>(ACTIVE_YEAR_CACHE_KEY);
  if (cached) {
    return cached;
  }

  let activeYear = new Date().getFullYear().toString();
  try {
    const academicSnap = await adminDb.collection("settings").doc("academic").get();
    const academicData = academicSnap.exists ? academicSnap.data() : null;
    if (academicData?.activeYear && /^\d{4}$/.test(academicData.activeYear)) {
      activeYear = academicData.activeYear;
    } else {
      const yearsSnap = await adminDb.collection("years").where("status", "==", "active").get();
      if (!yearsSnap.empty) {
        const sorted = [...yearsSnap.docs].sort((a, b) => b.id.localeCompare(a.id));
        activeYear = sorted[0].id;
      }
    }
  } catch {
    // Fall back to current calendar year if Firestore read fails
  }

  setServerCache(ACTIVE_YEAR_CACHE_KEY, activeYear, ACTIVE_YEAR_TTL_MS);
  return activeYear;
}
