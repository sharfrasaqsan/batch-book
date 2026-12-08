import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { UpdateTeacherSchema } from "@/lib/teachers";
import { getSignedAssetUrl, logDbQuery } from "@/lib/db";
import { friendlyDbError } from "@/lib/db/errors";
import { getTeacherSubjectsMap, syncTeacherSubjects } from "@/lib/db/teacher-subjects";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;
    logDbQuery("teachers:GET_ONE", { collegeId: ctx.collegeId, id });

    const { data: row, error } = await supabase
      .from("teachers")
      .select("id, user_id, full_name, email, phone, bio, photo_path, active, created_at, updated_at")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (error || !row) {
      return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    }

    const [photoUrl, subjectsMap] = await Promise.all([
      getSignedAssetUrl(supabase, row.photo_path),
      getTeacherSubjectsMap(supabase, ctx.collegeId, row.id),
    ]);

    return NextResponse.json({
      teacher: {
        id: row.id,
        userId: row.user_id,
        name: row.full_name,
        email: row.email,
        phone: row.phone,
        bio: row.bio,
        photoPath: row.photo_path,
        photoUrl: photoUrl ?? undefined,
        subjects: subjectsMap.get(row.id) || [],
        active: row.active,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch teacher." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const body = await request.json();
    const parsed = UpdateTeacherSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid teacher data." },
        { status: 400 }
      );
    }

    const { name, phone, bio, subjects } = parsed.data;
    const photoPath = typeof body.photoPath === "string" ? body.photoPath : undefined;

    const updateFields: Record<string, unknown> = {
      full_name: name.trim(),
      phone: phone.trim(),
      bio: bio?.trim() || "",
    };
    if (photoPath !== undefined) {
      updateFields.photo_path = photoPath || null;
    }

    const { data: updated, error } = await supabase
      .from("teachers")
      .update(updateFields)
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .select("id, user_id, full_name, email, phone, bio, photo_path, active, created_at, updated_at")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error ? friendlyDbError(error) : "Teacher not found." },
        { status: error ? 400 : 404 }
      );
    }

    const [photoUrl, syncedSubjects] = await Promise.all([
      getSignedAssetUrl(supabase, updated.photo_path),
      syncTeacherSubjects(supabase, ctx.collegeId, updated.id, subjects),
    ]);

    return NextResponse.json({
      success: true,
      teacher: {
        id: updated.id,
        name: updated.full_name,
        email: updated.email,
        phone: updated.phone,
        bio: updated.bio,
        photoPath: updated.photo_path,
        photoUrl: photoUrl ?? undefined,
        subjects: syncedSubjects,
        active: updated.active,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update teacher." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const admin = createAdminSupabaseClient();
    const { id } = await params;

    const { data: teacher } = await admin
      .from("teachers")
      .select("id, user_id")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    }

    const { error: delErr } = await admin
      .from("teachers")
      .update({ active: false })
      .eq("college_id", ctx.collegeId)
      .eq("id", id);

    if (delErr) {
      return NextResponse.json({ error: friendlyDbError(delErr) }, { status: 400 });
    }

    if (teacher.user_id) {
      await admin
        .from("memberships")
        .update({ active: false })
        .eq("college_id", ctx.collegeId)
        .eq("user_id", teacher.user_id)
        .eq("role", "teacher");
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to remove teacher." }, { status: 500 });
  }
}
