import { NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();

    const [{ data: logs, error }, { data: colleges }, { data: usersList }] = await Promise.all([
      admin
        .from("audit_log")
        .select("id, college_id, who, action, before, after, at")
        .or("action.like.platform_%,action.eq.cron_daily_run")
        .order("at", { ascending: false })
        .limit(100),
      admin.from("colleges").select("id, name, slug"),
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const collegeMap = new Map<string, string>();
    for (const c of colleges || []) {
      collegeMap.set(c.id, c.name);
    }

    const userMap = new Map<string, { name: string; email: string }>();
    for (const u of usersList?.users || []) {
      userMap.set(u.id, {
        name: (u.user_metadata?.full_name as string) || u.email || "",
        email: u.email || "",
      });
    }

    const activity = (logs || []).map((l) => {
      const actor = userMap.get(l.who);
      const whoLabel =
        l.who === "system:cron"
          ? "System Cron"
          : actor
          ? actor.name && actor.name !== actor.email
            ? `${actor.name} (${actor.email})`
            : actor.email
          : l.who;

      return {
        id: l.id,
        collegeId: l.college_id || "",
        collegeName: l.college_id ? collegeMap.get(l.college_id) || l.college_id : "Platform",
        who: l.who,
        whoLabel,
        action: l.action,
        before: l.before,
        after: l.after,
        at: l.at,
      };
    });

    return NextResponse.json({ activity });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load activity." }, { status: 500 });
  }
}
