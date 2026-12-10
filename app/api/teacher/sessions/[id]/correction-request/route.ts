import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { notifyCollegeOwners } from "@/lib/db/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const CorrectionRequestSchema = z.object({
  requestedStatus: z.enum(["held", "missed"]),
  reason: z.string().trim().min(5, "Please provide a brief reason (at least 5 characters)."),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ error: "No teacher profile found in this college." }, { status: 403 });
    }

    const supabase = await createServerSupabaseClient();
    const { id: sessionId } = await params;

    const body = await request.json();
    const parsed = CorrectionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid correction request." },
        { status: 400 }
      );
    }

    const { data: session } = await supabase
      .from("sessions")
      .select("id, teacher_id, session_date, classes(name)")
      .eq("college_id", ctx.collegeId)
      .eq("id", sessionId)
      .maybeSingle();

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    if (session.teacher_id !== ctx.teacherId) {
      return NextResponse.json(
        { error: "Unauthorized: you can only request corrections for your own sessions." },
        { status: 403 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: created, error } = await admin
      .from("correction_requests")
      .insert({
        college_id: ctx.collegeId,
        session_id: sessionId,
        teacher_id: ctx.teacherId,
        requested_status: parsed.data.requestedStatus,
        reason: parsed.data.reason,
        status: "pending",
      })
      .select("id, status, requested_status, reason, created_at")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Failed to submit correction request." },
        { status: 400 }
      );
    }

    await notifyCollegeOwners(
      ctx.collegeId,
      "Session Correction Request",
      `A teacher requested to mark ${(session as any).classes?.name || "a class"} (${session.session_date}) as ${parsed.data.requestedStatus}.`,
      "/owner/requests"
    );

    return NextResponse.json({ success: true, request: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to submit correction request." }, { status: 500 });
  }
}
