import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";
import type { ContactMessage } from "@/types";

export async function GET(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const filterStatus = searchParams.get("status") || "all";
    const summaryOnly = searchParams.get("summary") === "1";

    if (summaryOnly) {
      const cacheKey = "owner:messages:unread_count";
      const cachedCount = getServerCache<number>(cacheKey);
      if (cachedCount !== null) {
        return NextResponse.json({ unreadCount: cachedCount });
      }

      const unreadSnap = await adminDb
        .collection("contact_messages")
        .where("status", "==", "unread")
        .count()
        .get();
      const unreadCount = unreadSnap.data().count;
      setServerCache(cacheKey, unreadCount, 60 * 1000);
      return NextResponse.json({ unreadCount });
    }

    const listCacheKey = "owner:messages:list";
    let allMessages = getServerCache<ContactMessage[]>(listCacheKey);
    if (!allMessages) {
      const snap = await adminDb
        .collection("contact_messages")
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();

      allMessages = snap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data.name || "Anonymous",
          email: data.email || "",
          phone: data.phone || undefined,
          subject: data.subject || "General Inquiry",
          message: data.message || "",
          status: data.status || "unread",
          createdAt: data.createdAt || new Date().toISOString(),
        };
      });
      setServerCache(listCacheKey, allMessages, 60 * 1000);
    }

    const unreadCount = allMessages.filter((m) => m.status === "unread").length;

    let filtered = allMessages;
    if (filterStatus !== "all") {
      filtered = allMessages.filter((m) => m.status === filterStatus);
    }

    return NextResponse.json({
      messages: filtered,
      unreadCount,
      totalCount: allMessages.length,
    });
  } catch (error: any) {
    console.error("[Owner Messages] Failed to query contact messages:", error);
    const { status, message } = getSafeApiError(error, "Failed to load contact messages.");
    return NextResponse.json({ error: message }, { status });
  }
}
