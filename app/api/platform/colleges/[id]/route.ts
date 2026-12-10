import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const UpdateCollegeSchema = z.object({
  name: z.string().trim().min(2).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens only.")
    .optional(),
  timezone: z.string().trim().min(2).optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  publicSiteEnabled: z.boolean().optional(),
});

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const admin = createAdminSupabaseClient();

    const [{ data: college, error }, { data: ownerMems }, { data: teachers }, { data: usersList }] =
      await Promise.all([
        admin
          .from("colleges")
          .select("id, name, slug, timezone, address, phone, email, status, public_site_enabled, created_at")
          .eq("id", id)
          .maybeSingle(),
        admin
          .from("memberships")
          .select("id, user_id, active")
          .eq("college_id", id)
          .eq("role", "owner"),
        admin
          .from("teachers")
          .select("id, full_name, email, active")
          .eq("college_id", id)
          .order("full_name", { ascending: true }),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

    if (error || !college) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }

    const userMap = new Map<string, { name: string; email: string }>();
    for (const u of usersList?.users || []) {
      userMap.set(u.id, {
        name: (u.user_metadata?.full_name as string) || u.email || "",
        email: u.email || "",
      });
    }

    const owners = (ownerMems || []).map((m) => {
      const u = userMap.get(m.user_id);
      return {
        membershipId: m.id,
        userId: m.user_id,
        name: u?.name || "Owner",
        email: u?.email || "",
        active: m.active,
      };
    });

    // Only names and emails for teachers — never contact/student/fee/salary/timetable details
    const teacherSummaries = (teachers || []).map((t) => ({
      id: t.id,
      name: t.full_name,
      email: t.email,
      active: t.active,
    }));

    return NextResponse.json({
      college,
      owners,
      teachers: teacherSummaries,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load college." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id } = await params;
    const body = await request.json();
    const parsed = UpdateCollegeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const updateData: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.slug !== undefined) updateData.slug = parsed.data.slug;
    if (parsed.data.timezone !== undefined) updateData.timezone = parsed.data.timezone;
    if (parsed.data.address !== undefined) updateData.address = parsed.data.address;
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;
    if (parsed.data.publicSiteEnabled !== undefined) {
      updateData.public_site_enabled = parsed.data.publicSiteEnabled;
    }

    const { data: updated, error } = await admin
      .from("colleges")
      .update(updateData)
      .eq("id", id)
      .select("id, name, slug, timezone, address, phone, status, public_site_enabled")
      .single();

    if (error || !updated) {
      const msg = error?.code === "23505" ? "That slug is already in use by another college." : error?.message || "Update failed.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: id,
      who: adminUser.userId,
      action: "platform_update_college",
      after: updateData,
    });

    return NextResponse.json({ college: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update college." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const confirmName = typeof body?.confirmName === "string" ? body.confirmName.trim() : "";

    const admin = createAdminSupabaseClient();
    const { data: college, error: fetchErr } = await admin
      .from("colleges")
      .select("id, name")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !college) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }

    if (confirmName !== college.name.trim()) {
      return NextResponse.json(
        { error: "College name confirmation does not match." },
        { status: 400 }
      );
    }

    // Best-effort cleanup of stored college assets before cascade delete
    try {
      const { data: rootFiles } = await admin.storage.from("college-assets").list(id);
      const pathsToRemove = (rootFiles || [])
        .filter((f) => f.id !== null)
        .map((f) => `${id}/${f.name}`);
      const { data: teacherFiles } = await admin.storage.from("college-assets").list(`${id}/teachers`);
      for (const tf of teacherFiles || []) {
        if (tf.id !== null) pathsToRemove.push(`${id}/teachers/${tf.name}`);
      }
      if (pathsToRemove.length > 0) {
        await admin.storage.from("college-assets").remove(pathsToRemove);
      }
    } catch {
      // Storage cleanup failure should not block college deletion
    }

    const { error: delErr } = await admin.from("colleges").delete().eq("id", id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete college." }, { status: 500 });
  }
}
