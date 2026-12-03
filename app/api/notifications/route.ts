import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";
import { withFirestoreMetrics } from "@/lib/firestore-metrics";
import type { AppNotification } from "@/types";

/**
 * GET /api/notifications
 * Returns in-app notifications for the authenticated user, sorted by createdAt descending.
 * By default (or ?summary=1), returns unreadCount + latest 10 notifications.
 * Pass ?full=1 to fetch the full list (up to 50).
 */
export const GET = withFirestoreMetrics("GET /api/notifications", async (request: NextRequest) => {
  const { user, errorResponse } = await verifyApiAuth(request, ["owner", "teacher"]);
  if (errorResponse) return errorResponse;

  const userId = user!.uid;
  const { searchParams } = new URL(request.url);
  const isFull = searchParams.get("full") === "1";
  const limitCount = isFull ? 50 : 10;

  const cacheKey = `notifications:${userId}:${isFull ? "full" : "summary"}`;
  const cached = getServerCache<{ notifications: AppNotification[]; unreadCount: number }>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const notifsCol = adminDb.collection("notifications");

    const [notifsSnap, unreadCountSnap] = await Promise.all([
      notifsCol
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .limit(limitCount)
        .get()
        .catch(() => notifsCol.where("userId", "==", userId).limit(limitCount).get()),
      notifsCol
        .where("userId", "==", userId)
        .where("readAt", "==", null)
        .count()
        .get()
        .catch(() => null),
    ]);

    const notifications: AppNotification[] = [];
    let fallbackUnread = 0;

    notifsSnap.forEach((doc) => {
      const data = doc.data() as AppNotification;
      notifications.push({
        id: doc.id,
        userId: data.userId,
        title: data.title,
        body: data.body,
        link: data.link || "/",
        readAt: data.readAt || null,
        createdAt: data.createdAt,
      });

      if (!data.readAt) {
        fallbackUnread++;
      }
    });

    notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const unreadCount = unreadCountSnap ? unreadCountSnap.data().count : fallbackUnread;

    const payload = { notifications, unreadCount };
    setServerCache(cacheKey, payload, 60 * 1000);
    return NextResponse.json(payload);
  } catch (error: any) {
    console.error("GET /api/notifications error:", error);
    const { status, message } = getSafeApiError(error, "Failed to load notifications.");
    return NextResponse.json({ error: message }, { status });
  }
});
