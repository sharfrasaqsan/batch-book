import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logDbQuery } from "@/lib/db";

/**
 * GET /api/notifications
 * Returns unreadCount and latest 10 notifications (or 50 when ?full=1)
 * strictly scoped to (college_id, user_id).
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();
    const isFull = new URL(request.url).searchParams.get("full") === "1";
    const limitCount = isFull ? 50 : 10;

    logDbQuery("notifications:GET", { collegeId: ctx.collegeId, userId: ctx.userId, limitCount });

    const [{ data: rows, error: listErr }, { count: unreadCount, error: cntErr }] =
      await Promise.all([
        supabase
          .from("notifications")
          .select("id, user_id, title, body, link, read_at, created_at")
          .eq("college_id", ctx.collegeId)
          .eq("user_id", ctx.userId)
          .order("created_at", { ascending: false })
          .limit(limitCount),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("college_id", ctx.collegeId)
          .eq("user_id", ctx.userId)
          .is("read_at", null),
      ]);

    if (listErr || cntErr) {
      return NextResponse.json(
        { error: listErr?.message || cntErr?.message || "Failed to load notifications." },
        { status: 500 }
      );
    }

    const notifications = (rows || []).map((n) => ({
      id: n.id,
      userId: n.user_id,
      title: n.title,
      body: n.body,
      link: n.link,
      readAt: n.read_at,
      createdAt: n.created_at,
    }));

    return NextResponse.json({
      notifications,
      unreadCount: unreadCount ?? 0,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load notifications." }, { status: 500 });
  }
}
