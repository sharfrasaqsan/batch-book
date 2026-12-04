import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { findOrCreateAuthUser, removeSuperAdmin } from "@/lib/platform";

export const dynamic = "force-dynamic";

const AddAdminSchema = z.object({
  email: z.string().trim().email("Valid email is required."),
  fullName: z.string().trim().min(2).default("Platform Admin"),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();

    const [{ data: rows, error }, { data: usersList }] = await Promise.all([
      admin.from("platform_admins").select("user_id, created_at").order("created_at", { ascending: true }),
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const userMap = new Map<string, { email: string; fullName: string }>();
    for (const u of usersList?.users || []) {
      userMap.set(u.id, {
        email: u.email || "",
        fullName: (u.user_metadata?.full_name as string) || u.email || "",
      });
    }

    const admins = (rows || []).map((r) => {
      const info = userMap.get(r.user_id);
      return {
        userId: r.user_id,
        email: info?.email || "",
        fullName: info?.fullName || "Super Admin",
        createdAt: r.created_at,
      };
    });

    return NextResponse.json({ admins });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load admins." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const body = await request.json();
    const parsed = AddAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid admin payload." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const { userId, isNewUser } = await findOrCreateAuthUser(
      admin,
      parsed.data.email,
      parsed.data.fullName,
      origin
    );

    const { error } = await admin.from("platform_admins").upsert({ user_id: userId });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      userId,
      invited: isNewUser,
    }, { status: 201 });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Failed to add admin." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const userId = new URL(request.url).searchParams.get("userId");
    if (!userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    await removeSuperAdmin(admin, userId);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err?.message || "Failed to remove admin." },
      { status: 400 }
    );
  }
}
