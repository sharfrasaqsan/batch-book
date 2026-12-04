import { NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logDbQuery } from "@/lib/db";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    logDbQuery("owner/requests:GET", { collegeId: ctx.collegeId });

    const { data, error } = await supabase
      .from("correction_requests")
      .select(
        "id, session_id, teacher_id, requested_status, reason, status, resolved_by, resolved_at, created_at, teachers(full_name), sessions(session_date, start_time, end_time, classes(name))"
      )
      .eq("college_id", ctx.collegeId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const requests = (data || []).map((r: any) => ({
      id: r.id,
      sessionId: r.session_id,
      teacherId: r.teacher_id,
      teacherName: r.teachers?.full_name || "",
      className: r.sessions?.classes?.name || "",
      sessionDate: r.sessions?.session_date || "",
      startTime: r.sessions?.start_time ? String(r.sessions.start_time).slice(0, 5) : "",
      endTime: r.sessions?.end_time ? String(r.sessions.end_time).slice(0, 5) : "",
      requestedStatus: r.requested_status,
      reason: r.reason,
      status: r.status,
      resolvedAt: r.resolved_at,
      createdAt: r.created_at,
    }));

    return NextResponse.json({ requests });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load correction requests." }, { status: 500 });
  }
}
