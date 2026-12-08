import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { findOrCreateAuthUser } from "@/lib/platform";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const AddOwnerSchema = z.object({
  action: z.enum(["add", "resend_invite", "reset_password"]).default("add"),
  fullName: z.string().trim().min(2).optional(),
  email: z.string().trim().email("Valid email is required."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .optional()
    .or(z.literal("")),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: collegeId } = await params;
    const body = await request.json();
    const parsed = AddOwnerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const requestOrigin = new URL(request.url).origin;
    const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
    const origin =
      configuredUrl && !configuredUrl.includes("localhost")
        ? configuredUrl
        : requestOrigin;
    const email = parsed.data.email.toLowerCase();

    if (parsed.data.action === "resend_invite" || parsed.data.action === "reset_password") {
      const { error: resetErr } = await admin.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/reset-password`,
      });
      if (resetErr) {
        return NextResponse.json({ error: resetErr.message }, { status: 400 });
      }

      await admin.from("audit_log").insert({
        college_id: collegeId,
        who: adminUser.userId,
        action:
          parsed.data.action === "resend_invite"
            ? "platform_resend_owner_invite"
            : "platform_send_owner_password_reset",
        after: { email },
      });

      return NextResponse.json({
        success: true,
        message:
          parsed.data.action === "resend_invite"
            ? `Invite sent to ${email}.`
            : `Password reset email sent to ${email}.`,
      });
    }

    if (!parsed.data.fullName) {
      return NextResponse.json({ error: "Owner full name is required." }, { status: 400 });
    }

    const hasPassword = Boolean(parsed.data.password?.trim());
    const { userId, isNewUser } = await findOrCreateAuthUser(
      admin,
      email,
      parsed.data.fullName,
      origin,
      parsed.data.password
    );

    const { error: memErr } = await admin.from("memberships").upsert(
      {
        user_id: userId,
        college_id: collegeId,
        role: "owner",
        active: true,
      },
      { onConflict: "user_id,college_id,role" }
    );

    if (memErr) {
      return NextResponse.json({ error: memErr.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: "platform_add_owner",
      after: { email, user_id: userId, invited: isNewUser },
    });

    return NextResponse.json({
      success: true,
      userId,
      invited: isNewUser,
      message: isNewUser
        ? hasPassword
          ? `Owner added with password for ${email}.`
          : `Owner added and invite sent to ${email}.`
        : `Owner membership added for ${email}.`,
    });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Operation failed." }, { status: 500 });
  }
}

const ToggleOwnerSchema = z.object({
  membershipId: z.string().uuid("Invalid membership ID."),
  active: z.boolean(),
});

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: collegeId } = await params;
    const body = await request.json();
    const parsed = ToggleOwnerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from("memberships")
      .update({ active: parsed.data.active })
      .eq("id", parsed.data.membershipId)
      .eq("college_id", collegeId)
      .eq("role", "owner")
      .select("id, user_id, active")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Owner membership not found." },
        { status: 404 }
      );
    }

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: parsed.data.active ? "platform_reactivate_owner" : "platform_deactivate_owner",
      after: { membership_id: updated.id, user_id: updated.user_id, active: updated.active },
    });

    return NextResponse.json({
      success: true,
      active: updated.active,
      message: updated.active ? "Owner reactivated." : "Owner deactivated.",
    });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Failed to update owner." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: collegeId } = await params;
    const membershipId = new URL(request.url).searchParams.get("membershipId")?.trim() || "";

    if (!membershipId) {
      return NextResponse.json({ error: "membershipId is required." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const { data: existing, error: fetchErr } = await admin
      .from("memberships")
      .select("id, user_id")
      .eq("id", membershipId)
      .eq("college_id", collegeId)
      .eq("role", "owner")
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Owner membership not found." }, { status: 404 });
    }

    const { error: delErr } = await admin
      .from("memberships")
      .delete()
      .eq("id", membershipId)
      .eq("college_id", collegeId)
      .eq("role", "owner");

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: collegeId,
      who: adminUser.userId,
      action: "platform_remove_owner",
      after: { membership_id: existing.id, user_id: existing.user_id },
    });

    return NextResponse.json({ success: true, message: "Owner removed from college." });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Failed to remove owner." }, { status: 500 });
  }
}
