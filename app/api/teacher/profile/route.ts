import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ profile: null });
    }

    const supabase = await createServerSupabaseClient();
    const { data: teacher } = await supabase
      .from("teachers")
      .select("id, full_name, email, phone, bio, photo_path, active")
      .eq("college_id", ctx.collegeId)
      .eq("id", ctx.teacherId)
      .maybeSingle();

    if (!teacher) {
      return NextResponse.json({ profile: null });
    }

    const photoUrl = await getSignedAssetUrl(supabase, teacher.photo_path);

    return NextResponse.json({
      profile: {
        id: teacher.id,
        name: teacher.full_name,
        email: teacher.email,
        phone: teacher.phone,
        bio: teacher.bio,
        photoPath: teacher.photo_path,
        photoUrl,
        active: teacher.active,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    if (!ctx.teacherId) {
      return NextResponse.json({ error: "Teacher record not found." }, { status: 404 });
    }

    const supabase = await createServerSupabaseClient();
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    if (typeof body.phone === "string") updates.phone = body.phone.trim();
    if (typeof body.bio === "string") updates.bio = body.bio.trim();

    const { error } = await supabase
      .from("teachers")
      .update(updates)
      .eq("college_id", ctx.collegeId)
      .eq("id", ctx.teacherId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
