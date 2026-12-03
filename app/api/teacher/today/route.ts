import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { getColomboNow, getMarkingWindowDetails } from "@/lib/dates";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { resolveActiveYearId } from "@/lib/active-year";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";
import { withFirestoreMetrics } from "@/lib/firestore-metrics";
import { addDays, format, subDays } from "date-fns";
import type { Session } from "@/types";

/**
 * GET /api/teacher/today
 * Returns today's sessions, unmarked urgent sessions from the last 3 days (with days left),
 * and upcoming sessions. Teachers can ONLY see their own sessions.
 */
export const GET = withFirestoreMetrics("GET /api/teacher/today", async (request: NextRequest) => {
  const { user, errorResponse } = await verifyApiAuth(request, ["teacher"]);
  if (errorResponse) return errorResponse;

  try {
    const teacherId = user!.uid;
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = await resolveActiveYearId(cookieYear);

    const now = getColomboNow();
    const todayStr = format(now, "yyyy-MM-dd");
    const todayWeekday = now.getDay();
    const threeDaysAgoStr = format(subDays(now, 3), "yyyy-MM-dd");
    const fourteenDaysAheadStr = format(addDays(now, 14), "yyyy-MM-dd");

    const sessionsCol = adminDb.collection("years").doc(yearId).collection("sessions");
    const slotsCol = adminDb.collection("years").doc(yearId).collection("slots");

    // Fetch teacher profile + date-windowed sessions + today's slots in parallel
    const [teacherDoc, primarySessionsSnap, multiSessionsSnap, primarySlotsSnap, multiSlotsSnap] =
      await Promise.all([
        adminDb.collection("teachers").doc(teacherId).get(),
        sessionsCol
          .where("teacherId", "==", teacherId)
          .where("date", ">=", threeDaysAgoStr)
          .where("date", "<=", fourteenDaysAheadStr)
          .get()
          .catch(async (err: any) => {
            if (err?.code === 9 || String(err?.message || "").includes("index")) {
              const dateSnap = await sessionsCol
                .where("date", ">=", threeDaysAgoStr)
                .where("date", "<=", fourteenDaysAheadStr)
                .get();
              return {
                forEach: (cb: (doc: any) => void) => {
                  dateSnap.forEach((doc) => {
                    const d = doc.data();
                    if (d.teacherId === teacherId || (Array.isArray(d.teacherIds) && d.teacherIds.includes(teacherId))) {
                      cb(doc);
                    }
                  });
                },
              } as any;
            }
            throw err;
          }),
        sessionsCol
          .where("teacherIds", "array-contains", teacherId)
          .where("date", ">=", threeDaysAgoStr)
          .where("date", "<=", fourteenDaysAheadStr)
          .get()
          .catch(() => ({ forEach: () => {} } as any)),
        slotsCol.where("teacherId", "==", teacherId).get(),
        slotsCol.where("teacherIds", "array-contains", teacherId).get(),
      ]);

    const teacherName = teacherDoc.exists ? teacherDoc.data()?.name || "Teacher" : "Teacher";

    const seenSessionIds = new Set<string>();
    const allTeacherSessions: (Session & { markingDetails?: any })[] = [];

    const addSession = (doc: any) => {
      if (seenSessionIds.has(doc.id)) return;
      seenSessionIds.add(doc.id);
      const data = doc.data();
      allTeacherSessions.push({
        id: doc.id,
        classId: data.classId,
        className: data.className || "Class",
        grade: data.grade || "",
        subject: data.subject || "",
        yearId: data.yearId || yearId,
        teacherId: data.teacherId,
        teacherName: data.teacherName || teacherName,
        isMultiTeacher: data.isMultiTeacher,
        teachers: data.teachers,
        slotId: data.slotId,
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        type: data.type || "regular",
        status: data.status || "scheduled",
        countsForMonth: data.countsForMonth || data.date?.substring(0, 7),
        markedAt: data.markedAt,
        markedBy: data.markedBy,
        locked: data.locked || false,
      });
    };

    primarySessionsSnap.forEach(addSession);
    multiSessionsSnap.forEach(addSession);

    // 1. Unmarked urgent sessions from the last 3 days
    // Appears first with days left warning
    const unmarkedUrgent: (Session & { markingDetails: any })[] = [];
    const todaySessions: (Session & { markingDetails: any })[] = [];
    const upcomingSessions: (Session & { markingDetails: any })[] = [];

    for (const session of allTeacherSessions) {
      const markingDetails = getMarkingWindowDetails(session.date, session.startTime, now);

      if (session.status === "scheduled" && session.date < todayStr && session.date >= threeDaysAgoStr) {
        unmarkedUrgent.push({ ...session, markingDetails });
      } else if (session.date === todayStr) {
        todaySessions.push({ ...session, markingDetails });
      } else if (session.date > todayStr) {
        upcomingSessions.push({ ...session, markingDetails });
      }
    }

    // Sort unmarked urgent by date ascending (most urgent first)
    unmarkedUrgent.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

    // Ensure any active timetable slot scheduled for today's weekday has a session entry
    const existingSlotIdsToday = new Set(todaySessions.map((s) => s.slotId).filter(Boolean));
    const seenSlotIds = new Set<string>();
    const allTeacherSlots: Array<{ id: string; data: any }> = [];
    const missingSlotDocs: any[] = [];
    const collectSlot = (doc: any) => {
      if (seenSlotIds.has(doc.id)) return;
      seenSlotIds.add(doc.id);
      const data = doc.data();
      allTeacherSlots.push({ id: doc.id, data });

      if (existingSlotIdsToday.has(doc.id)) return;
      if (Number(data.weekday) !== todayWeekday) return;
      if (data.isTemporary && data.specificDate && data.specificDate !== todayStr) return;
      if (data.validTo && data.validTo < todayStr) return;
      missingSlotDocs.push(doc);
    };
    primarySlotsSnap.forEach(collectSlot);
    multiSlotsSnap.forEach(collectSlot);

    // Project upcoming sessions from active timetable slots for the next 14 days (in-memory, 0 extra reads/writes)
    const existingUpcomingKeys = new Set(
      upcomingSessions.map((s) => `${s.slotId || ""}_${s.date}`)
    );
    for (let offset = 1; offset <= 14; offset++) {
      const futureDate = addDays(now, offset);
      const futureDateStr = format(futureDate, "yyyy-MM-dd");
      const futureWeekday = futureDate.getDay();

      for (const slot of allTeacherSlots) {
        const s = slot.data;
        if (Number(s.weekday) !== futureWeekday) continue;
        if (s.isTemporary && s.specificDate && s.specificDate !== futureDateStr) continue;
        if (s.validTo && s.validTo < futureDateStr) continue;

        const key = `${slot.id}_${futureDateStr}`;
        if (existingUpcomingKeys.has(key)) continue;
        existingUpcomingKeys.add(key);

        upcomingSessions.push({
          id: key,
          slotId: slot.id,
          classId: s.classId,
          className: s.className || "Class",
          grade: s.grade || "",
          subject: s.subject || "",
          yearId,
          teacherId: s.teacherId,
          teacherName: s.teacherName || teacherName,
          ...(s.isMultiTeacher ? { isMultiTeacher: s.isMultiTeacher } : {}),
          ...(s.teachers ? { teachers: s.teachers } : {}),
          ...(s.teacherIds ? { teacherIds: s.teacherIds } : {}),
          date: futureDateStr,
          startTime: s.startTime,
          endTime: s.endTime,
          type: s.isTemporary ? "extra" : "regular",
          status: "scheduled",
          countsForMonth: s.countsForMonth || futureDateStr.substring(0, 7),
          locked: false,
          markingDetails: getMarkingWindowDetails(futureDateStr, s.startTime, now),
        });
      }
    }

    if (missingSlotDocs.length > 0) {
      const batch = adminDb.batch();
      const sessionsCol = adminDb.collection("years").doc(yearId).collection("sessions");

      for (const slotDoc of missingSlotDocs) {
        const s = slotDoc.data();
        const sessionId = `${slotDoc.id}_${todayStr}`;
        const newSession: Session = {
          id: sessionId,
          slotId: slotDoc.id,
          classId: s.classId,
          className: s.className || "Class",
          grade: s.grade || "",
          subject: s.subject || "",
          yearId,
          teacherId: s.teacherId,
          teacherName: s.teacherName || teacherName,
          ...(s.isMultiTeacher ? { isMultiTeacher: s.isMultiTeacher } : {}),
          ...(s.teachers ? { teachers: s.teachers } : {}),
          ...(s.teacherIds ? { teacherIds: s.teacherIds } : {}),
          date: todayStr,
          startTime: s.startTime,
          endTime: s.endTime,
          type: s.isTemporary ? "extra" : "regular",
          status: "scheduled",
          countsForMonth: s.countsForMonth || todayStr.substring(0, 7),
          locked: false,
        };
        batch.set(sessionsCol.doc(sessionId), newSession, { merge: true });
        todaySessions.push({
          ...newSession,
          markingDetails: getMarkingWindowDetails(todayStr, s.startTime, now),
        });
      }
      await batch.commit();
    }

    // Sort today sessions by startTime
    todaySessions.sort((a, b) => a.startTime.localeCompare(b.startTime));

    // Sort upcoming by date ascending, take next 10
    upcomingSessions.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const nextUpcoming = upcomingSessions.slice(0, 10);

    const payload = {
      today: todayStr,
      teacherName,
      teacherId,
      unmarkedUrgent,
      todaySessions,
      upcomingSessions: nextUpcoming,
      totalUnmarkedCount: unmarkedUrgent.length,
    };

    return NextResponse.json(payload);
  } catch (error: any) {
    const { status, message } = getSafeApiError(error, "Failed to load teacher dashboard.");
    return NextResponse.json({ error: message }, { status });
  }
});
