import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getActiveYearId } from "@/lib/active-year";
import { getColomboNow } from "@/lib/dates";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";
import { withFirestoreMetrics } from "@/lib/firestore-metrics";

export const GET = withFirestoreMetrics("GET /api/owner/dashboard", async (request: NextRequest) => {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const queryYear = request.nextUrl.searchParams.get("year");
    const { yearId: selectedYear, errorResponse: yearError } = await getActiveYearId(
      request,
      queryYear && /^\d{4}$/.test(queryYear) ? queryYear : null
    );
    if (yearError) return yearError;

    const todayWeekday = getColomboNow().getDay();
    const cacheKey = `owner_dashboard:${selectedYear}:${todayWeekday}`;
    const cached = getServerCache<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    const [studentsCountSnap, classesCountSnap, teachersCountSnap, requestsCountSnap, slotsSnapPrimary] =
      await Promise.all([
        adminDb.collection("students").where("active", "==", true).count().get(),
        adminDb
          .collection("years")
          .doc(selectedYear)
          .collection("classes")
          .where("active", "==", true)
          .count()
          .get(),
        adminDb.collection("teachers").where("active", "==", true).count().get(),
        adminDb.collection("requests").where("status", "==", "pending").count().get(),
        adminDb
          .collection("years")
          .doc(selectedYear)
          .collection("slots")
          .where("weekday", "==", todayWeekday)
          .get(),
      ]);

    let slotsSnap = slotsSnapPrimary;
    if (slotsSnap.empty) {
      slotsSnap = await adminDb
        .collection("years")
        .doc(selectedYear)
        .collection("timetableSlots")
        .where("weekday", "==", todayWeekday)
        .get();
    }

    const todaySessions = slotsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) =>
        (a.startTime || "").localeCompare(b.startTime || "")
      );

    const payload = {
      selectedYear,
      studentCount: studentsCountSnap.data().count,
      classCount: classesCountSnap.data().count,
      teacherCount: teachersCountSnap.data().count,
      pendingRequestCount: requestsCountSnap.data().count,
      todaySessions,
    };

    setServerCache(cacheKey, payload, 45 * 1000);
    return NextResponse.json(payload);
  } catch (err: any) {
    console.error("Failed to fetch owner dashboard:", err);
    const { status, message } = getSafeApiError(err, "Failed to load dashboard data.");
    return NextResponse.json({ error: message }, { status });
  }
});
