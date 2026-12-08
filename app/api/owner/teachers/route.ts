import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { CreateTeacherSchema } from "@/lib/teachers";
import { getSignedAssetUrl, logDbQuery } from "@/lib/db";
import { getTeacherSubjectsMap, syncTeacherSubjects } from "@/lib/db/teacher-subjects";

/**
 * GET /api/owner/teachers
 * Returns all teachers for the active college along with their assigned classes.
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const yearId = searchParams.get("yearId");

    const { data: teachers, error } = await supabase
      .from("teachers")
      .select("id, user_id, full_name, email, phone, bio, photo_path, active, created_at, updated_at")
      .eq("college_id", ctx.collegeId)
      .order("full_name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let classesQuery = supabase
      .from("classes")
      .select("id, name, teacher_id, year_id")
      .eq("college_id", ctx.collegeId);
    if (yearId) {
      classesQuery = classesQuery.eq("year_id", yearId);
    }
    const [classesRes, subjectsMap] = await Promise.all([
      classesQuery,
      getTeacherSubjectsMap(supabase, ctx.collegeId),
    ]);
    const { data: classes } = classesRes;

    const classesMap = new Map<string, Array<{ id: string; name: string }>>();
    for (const c of classes || []) {
      const list = classesMap.get(c.teacher_id) || [];
      list.push({ id: c.id, name: c.name });
      classesMap.set(c.teacher_id, list);
    }

    const mapped = await Promise.all(
      (teachers || []).map(async (t) => {
        const assigned = classesMap.get(t.id) || [];
        const photoUrl = await getSignedAssetUrl(supabase, t.photo_path);
        return {
          id: t.id,
          userId: t.user_id,
          name: t.full_name,
          email: t.email,
          phone: t.phone,
          bio: t.bio,
          photoPath: t.photo_path,
          photoUrl: photoUrl ?? undefined,
          active: t.active,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
          subjects: subjectsMap.get(t.id) || [],
          assignedClasses: assigned,
          assignedClassesCount: assigned.length,
        };
      })
    );
    logDbQuery("teachers:GET", { collegeId: ctx.collegeId, count: mapped.length });

    return NextResponse.json({ teachers: mapped, collegeId: ctx.collegeId });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch teachers." }, { status: 500 });
  }
}

/**
 * POST /api/owner/teachers
 * Owner adds a teacher:
 * - If the email has no Supabase Auth account, create it and send a password-setup email.
 * - If the account already exists, only add a membership and teacher record for THIS college,
 *   without telling the owner that the account exists elsewhere.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const body = await request.json();
    const parsed = CreateTeacherSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid teacher data.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const { name, email, phone, bio, subjects, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const adminClient = createAdminSupabaseClient();

    // 1. Check if user already exists in Supabase Auth (without exposing existence to owner)
    let userId: string | null = null;
    const { data: usersList } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    const existingAuthUser = usersList?.users?.find(
      (u) => (u.email || "").toLowerCase() === normalizedEmail
    );

    if (existingAuthUser) {
      userId = existingAuthUser.id;
    } else {
      const trimmedPassword = password?.trim() || "";
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        email_confirm: true,
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
        user_metadata: { full_name: name.trim() },
      });

      if (createErr || !created?.user) {
        return NextResponse.json(
          { error: createErr?.message || "Failed to provision teacher account." },
          { status: 500 }
        );
      }

      userId = created.user.id;

      await adminClient.from("profiles").upsert({
        user_id: userId,
        full_name: name.trim(),
      });

      if (!trimmedPassword) {
        // Send password-setup email via Supabase Auth recovery flow
        const requestOrigin = new URL(request.url).origin;
        const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
        const siteUrl =
          configuredUrl && !configuredUrl.includes("localhost")
            ? configuredUrl
            : requestOrigin;
        await adminClient.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${siteUrl}/reset-password`,
        });
      }
    }

    // 2. Add or reactivate membership for THIS college only
    const { error: memErr } = await adminClient.from("memberships").upsert(
      {
        user_id: userId,
        college_id: ctx.collegeId,
        role: "teacher",
        active: true,
      },
      { onConflict: "user_id,college_id,role" }
    );

    if (memErr) {
      return NextResponse.json({ error: memErr.message }, { status: 500 });
    }

    // 3. Create teacher record for THIS college
    const { data: teacherRow, error: teacherErr } = await adminClient
      .from("teachers")
      .upsert(
        {
          college_id: ctx.collegeId,
          user_id: userId,
          full_name: name.trim(),
          email: normalizedEmail,
          phone: phone?.trim() || "",
          bio: bio?.trim() || "",
          active: true,
        },
        { onConflict: "college_id,user_id" }
      )
      .select("id, college_id, user_id, full_name, email, phone, bio, active, created_at")
      .single();

    if (teacherErr) {
      return NextResponse.json({ error: teacherErr.message }, { status: 500 });
    }

    const syncedSubjects = await syncTeacherSubjects(
      adminClient,
      ctx.collegeId,
      teacherRow.id,
      subjects
    );

    // Neutral response: never disclose whether the email already had an account elsewhere
    return NextResponse.json(
      {
        success: true,
        message: "Teacher added.",
        teacher: {
          id: teacherRow.id,
          name: teacherRow.full_name,
          email: teacherRow.email,
          phone: teacherRow.phone,
          bio: teacherRow.bio,
          subjects: syncedSubjects,
          active: teacherRow.active,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to add teacher." }, { status: 500 });
  }
}
