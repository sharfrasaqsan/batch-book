import * as webpush from "web-push";
import { createAdminSupabaseClient } from "../supabase/server.ts";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:admin@tutorialcollege.app";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

/**
 * Core multi-tenant notification function:
 * 1. Writes an in-app notification row to `public.notifications` scoped to (college_id, user_id).
 * 2. Sends Web Push via VAPID to `public.push_subscriptions` for that SAME (college_id, user_id).
 * 3. Removes invalid/expired push subscriptions (HTTP 404 / 410).
 */
export async function notify(
  userId: string,
  collegeId: string,
  title: string,
  body: string,
  link = "/"
): Promise<string> {
  if (!userId || !collegeId) return "";

  const admin = createAdminSupabaseClient();

  const { data: inserted, error: insErr } = await admin
    .from("notifications")
    .insert({
      college_id: collegeId,
      user_id: userId,
      title,
      body,
      link,
      read_at: null,
    })
    .select("id")
    .single();

  if (insErr) {
    console.warn("[Notifications] Failed to write in-app notification:", insErr.message);
  }

  if (ensureVapidConfigured()) {
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, keys")
      .eq("college_id", collegeId)
      .eq("user_id", userId);

    if (subs && subs.length > 0) {
      const payload = JSON.stringify({ title, body, link });
      const invalidIds: string[] = [];

      await Promise.allSettled(
        subs.map(async (sub: any) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: sub.keys },
              payload
            );
          } catch (pushErr: any) {
            if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
              invalidIds.push(sub.id);
            }
          }
        })
      );

      if (invalidIds.length > 0) {
        await admin
          .from("push_subscriptions")
          .delete()
          .eq("college_id", collegeId)
          .in("id", invalidIds);
      }
    }
  }

  return inserted?.id || "";
}

/**
 * Sends both in-app and Web Push notifications to all active owners of a college.
 */
export async function notifyCollegeOwners(
  collegeId: string,
  title: string,
  body: string,
  link = "/owner"
): Promise<number> {
  try {
    const admin = createAdminSupabaseClient();
    const { data: ownerRows } = await admin
      .from("memberships")
      .select("user_id")
      .eq("college_id", collegeId)
      .eq("role", "owner")
      .eq("active", true);

    const uniqueUserIds = Array.from(
      new Set((ownerRows || []).map((r) => r.user_id).filter(Boolean))
    );

    await Promise.allSettled(
      uniqueUserIds.map((userId) => notify(userId, collegeId, title, body, link))
    );
    return uniqueUserIds.length;
  } catch (err) {
    console.warn("[Notifications] notifyCollegeOwners error:", err);
    return 0;
  }
}
