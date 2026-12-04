import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const { data: teacher } = await supabase
      .from("teachers")
      .select("id, full_name, active")
      .eq("college_id", ctx.collegeId)
      .eq("user_id", ctx.userId)
      .maybeSingle();

    return NextResponse.json({
      isTeacher: Boolean(teacher && teacher.active),
      teacherId: teacher?.id ?? null,
      teacherName: teacher?.full_name ?? "",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to check teaching mode." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const admin = createAdminSupabaseClient();
    const body = await request.json();
    const enable = Boolean(body.enable);
    const teacherName =
      typeof body.teacherName === "string" && body.teacherName.trim()
        ? body.teacherName.trim()
        : ctx.email;

    if (enable) {
      await admin.from("memberships").upsert(
        {
          user_id: ctx.userId,
          college_id: ctx.collegeId,
          role: "teacher",
          active: true,
        },
        { onConflict: "user_id,college_id,role" }
      );

      const { data: teacher } = await admin
        .from("teachers")
        .upsert(
          {
            college_id: ctx.collegeId,
            user_id: ctx.userId,
            full_name: teacherName,
            email: ctx.email,
            active: true,
          },
          { onConflict: "college_id,user_id" }
        )
        .select("id, full_name")
        .single();

      return NextResponse.json({
        success: true,
        isTeacher: true,
        teacherId: teacher?.id,
        teacherName: teacher?.full_name,
      });
    }

    await admin
      .from("teachers")
      .update({ active: false })
      .eq("college_id", ctx.collegeId)
      .eq("user_id", ctx.userId);

    return NextResponse.json({ success: true, isTeacher: false });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update teaching mode." }, { status: 500 });
  }
}
