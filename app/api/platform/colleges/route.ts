import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { CreateCollegeSchema, createCollegeWithOwner } from "@/lib/platform";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();
    const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() || "";

    const [{ data: colleges, error: colErr }, { data: counts }, { data: ownerRows }, { data: usersList }] =
      await Promise.all([
        admin
          .from("colleges")
          .select("id, name, slug, timezone, status, logo_path, created_at")
          .order("created_at", { ascending: false }),
        admin
          .from("platform_college_counts")
          .select("college_id, teacher_count, student_count"),
        admin
          .from("memberships")
          .select("college_id, user_id, active")
          .eq("role", "owner")
          .eq("active", true),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

    if (colErr) {
      return NextResponse.json({ error: colErr.message }, { status: 500 });
    }

    const userMap = new Map<string, { email: string; name: string }>();
    for (const u of usersList?.users || []) {
      userMap.set(u.id, {
        email: u.email || "",
        name: (u.user_metadata?.full_name as string) || u.email || "",
      });
    }

    const countMap = new Map<string, { teacherCount: number; studentCount: number }>();
    for (const c of counts || []) {
      countMap.set(c.college_id, {
        teacherCount: Number(c.teacher_count || 0),
        studentCount: Number(c.student_count || 0),
      });
    }

    const ownersMap = new Map<string, Array<{ userId: string; name: string; email: string }>>();
    for (const m of ownerRows || []) {
      const u = userMap.get(m.user_id);
      const list = ownersMap.get(m.college_id) || [];
      list.push({
        userId: m.user_id,
        name: u?.name || "Owner",
        email: u?.email || "",
      });
      ownersMap.set(m.college_id, list);
    }

    let result = (colleges || []).map((c) => {
      const cnt = countMap.get(c.id) || { teacherCount: 0, studentCount: 0 };
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        timezone: c.timezone,
        status: c.status,
        createdAt: c.created_at,
        owners: ownersMap.get(c.id) || [],
        teacherCount: cnt.teacherCount,
        studentCount: cnt.studentCount,
      };
    });

    if (q) {
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          c.owners.some(
            (o) => o.name.toLowerCase().includes(q) || o.email.toLowerCase().includes(q)
          )
      );
    }

    return NextResponse.json({ colleges: result });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load colleges." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminUser = await requireSuperAdmin();
    const body = await request.json();
    const parsed = CreateCollegeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid college input." },
        { status: 400 }
      );
    }

    const adminClient = createAdminSupabaseClient();
    const requestOrigin = new URL(request.url).origin;
    const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
    const origin =
      configuredUrl && !configuredUrl.includes("localhost")
        ? configuredUrl
        : requestOrigin;
    const result = await createCollegeWithOwner(
      adminClient,
      parsed.data,
      adminUser.userId,
      origin
    );

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err?.message || "Failed to create college." },
      { status: 400 }
    );
  }
}
