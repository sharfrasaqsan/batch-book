import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { ToggleTeacherStatusSchema } from "@/lib/teachers";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/owner/teachers/[id]/status
 * Activates or deactivates a teacher inside THIS college only:
 * - Updates teachers.active for (college_id, id)
 * - Updates memberships.active ONLY for (user_id, college_id, role='teacher')
 * - Never disables the user's Supabase Auth account or memberships in other colleges.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const { id } = await params;

    const body = await request.json();
    const parsed = ToggleTeacherStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status payload." }, { status: 400 });
    }

    const { active } = parsed.data;
    const adminClient = createAdminSupabaseClient();

    const { data: teacher, error: fetchErr } = await adminClient
      .from("teachers")
      .select("id, user_id, college_id")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !teacher) {
      return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    }

    const { error: updateTeacherErr } = await adminClient
      .from("teachers")
      .update({ active })
      .eq("college_id", ctx.collegeId)
      .eq("id", id);

    if (updateTeacherErr) {
      return NextResponse.json({ error: updateTeacherErr.message }, { status: 500 });
    }

    if (teacher.user_id) {
      const { error: memErr } = await adminClient
        .from("memberships")
        .update({ active })
        .eq("college_id", ctx.collegeId)
        .eq("user_id", teacher.user_id)
        .eq("role", "teacher");

      if (memErr) {
        return NextResponse.json({ error: memErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      active,
      message: active ? "Teacher activated." : "Teacher deactivated.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update teacher status." }, { status: 500 });
  }
}
