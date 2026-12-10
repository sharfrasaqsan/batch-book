import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";

const CollegeUpdateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().email().or(z.literal("")).optional(),
});

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();
    const admin = createAdminSupabaseClient();

    const { data: col, error } = await supabase
      .from("colleges")
      .select("id, name, slug, timezone, address, phone, email, logo_path, status, public_site_enabled")
      .eq("id", ctx.collegeId)
      .single();

    if (error || !col) {
      return NextResponse.json({ error: "College not found." }, { status: 404 });
    }

    const logoUrl = await getSignedAssetUrl(admin, col.logo_path);

    return NextResponse.json({
      profile: {
        id: col.id,
        name: col.name,
        slug: col.slug,
        timezone: col.timezone,
        address: col.address,
        phone: col.phone,
        email: col.email,
        logoPath: col.logo_path,
        logoUrl,
        status: col.status,
        publicSiteEnabled: Boolean(col.public_site_enabled),
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load college profile." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json();
    const parsed = CollegeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid college settings." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.address !== undefined) updates.address = parsed.data.address;
    if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone;
    if (parsed.data.email !== undefined) updates.email = parsed.data.email;

    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from("colleges")
      .update(updates)
      .eq("id", ctx.collegeId)
      .select("id, name, slug, timezone, address, phone, email, logo_path, status, public_site_enabled")
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || "Failed to update college." }, { status: 400 });
    }

    const logoUrl = await getSignedAssetUrl(admin, updated.logo_path);

    return NextResponse.json({
      success: true,
      profile: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        timezone: updated.timezone,
        address: updated.address,
        phone: updated.phone,
        email: updated.email,
        logoPath: updated.logo_path,
        logoUrl,
        status: updated.status,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update college settings." }, { status: 500 });
  }
}
