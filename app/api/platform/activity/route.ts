import { NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();

    const [{ data: logs, error }, { data: colleges }] = await Promise.all([
      admin
        .from("audit_log")
        .select("id, college_id, who, action, before, after, at")
        .like("action", "platform_%")
        .order("at", { ascending: false })
        .limit(100),
      admin.from("colleges").select("id, name, slug"),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const collegeMap = new Map<string, string>();
    for (const c of colleges || []) {
      collegeMap.set(c.id, c.name);
    }

    const activity = (logs || []).map((l) => ({
      id: l.id,
      collegeId: l.college_id,
      collegeName: collegeMap.get(l.college_id) || l.college_id,
      who: l.who,
      action: l.action,
      before: l.before,
      after: l.after,
      at: l.at,
    }));

    return NextResponse.json({ activity });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load activity." }, { status: 500 });
  }
}
