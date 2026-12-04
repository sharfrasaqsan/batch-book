import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const CreateCollegeSchema = z.object({
  name: z.string().trim().min(2, "College name is required."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens."),
  timezone: z.string().trim().min(1).default("Asia/Colombo"),
  ownerFullName: z.string().trim().min(2, "Owner full name is required."),
  ownerEmail: z.string().trim().email("Valid owner email is required."),
});

export type CreateCollegeInput = z.infer<typeof CreateCollegeSchema>;

function currentYearLabelForTimezone(timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
    }).format(new Date());
  } catch {
    return new Date().getFullYear().toString();
  }
}

/**
 * Finds an existing Supabase Auth user by email or creates a new one,
 * ensures profiles row exists, and sends a password setup email when newly created.
 */
export async function findOrCreateAuthUser(
  adminClient: SupabaseClient,
  email: string,
  fullName: string,
  redirectOrigin: string
): Promise<{ userId: string; isNewUser: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();

  const { data: listData, error: listErr } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    throw new Error(`Failed to lookup users: ${listErr.message}`);
  }

  const existing = (listData?.users || []).find(
    (u: { id: string; email?: string }) => (u.email || "").toLowerCase() === normalizedEmail
  );

  if (existing) {
    return { userId: existing.id, isNewUser: false };
  }

  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email: normalizedEmail,
    email_confirm: true,
    user_metadata: { full_name: fullName.trim() },
  });

  if (createErr || !created?.user) {
    throw new Error(createErr?.message || "Failed to create owner auth account.");
  }

  const userId = created.user.id;

  const { error: profileErr } = await adminClient.from("profiles").upsert({
    user_id: userId,
    full_name: fullName.trim(),
  });
  if (profileErr) {
    throw new Error(`Failed to create user profile: ${profileErr.message}`);
  }

  await adminClient.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${redirectOrigin}/reset-password`,
  });

  return { userId, isNewUser: true };
}

/**
 * Creates a college, seeds grades 1-13 and first academic year, provisions/reuses
 * the initial owner account, adds the owner membership, and logs the action.
 * Cleans up the college row on any failure so a half-created college never remains.
 */
export async function createCollegeWithOwner(
  adminClient: SupabaseClient,
  input: CreateCollegeInput,
  actorUserId: string,
  redirectOrigin: string
) {
  const parsed = CreateCollegeSchema.parse(input);
  let createdCollegeId: string | null = null;

  try {
    const { data: college, error: colErr } = await adminClient
      .from("colleges")
      .insert({
        name: parsed.name,
        slug: parsed.slug,
        timezone: parsed.timezone,
        status: "active",
      })
      .select("id, name, slug, timezone, status, created_at")
      .single();

    if (colErr || !college) {
      throw new Error(colErr?.message || "Failed to create college.");
    }
    createdCollegeId = college.id;

    // 1. Seed grades 1..13
    const { error: gradesErr } = await adminClient.rpc("create_college_defaults", {
      p_college_id: college.id,
    });
    if (gradesErr) {
      throw new Error(`Failed to seed grades: ${gradesErr.message}`);
    }

    // 2. Seed first academic year
    const yearLabel = currentYearLabelForTimezone(parsed.timezone);
    const { error: yearErr } = await adminClient.from("academic_years").insert({
      college_id: college.id,
      label: yearLabel,
      is_active: true,
      finished: false,
    });
    if (yearErr) {
      throw new Error(`Failed to seed first academic year: ${yearErr.message}`);
    }

    // 3. Provision or reuse owner user
    const { userId: ownerUserId, isNewUser } = await findOrCreateAuthUser(
      adminClient,
      parsed.ownerEmail,
      parsed.ownerFullName,
      redirectOrigin
    );

    // 4. Create owner membership
    const { error: memErr } = await adminClient.from("memberships").insert({
      user_id: ownerUserId,
      college_id: college.id,
      role: "owner",
      active: true,
    });
    if (memErr) {
      throw new Error(`Failed to create owner membership: ${memErr.message}`);
    }

    // 5. Audit log
    await adminClient.from("audit_log").insert({
      college_id: college.id,
      who: actorUserId,
      action: "platform_create_college",
      after: {
        name: college.name,
        slug: college.slug,
        timezone: college.timezone,
        owner_email: parsed.ownerEmail.toLowerCase(),
        owner_user_id: ownerUserId,
        invited: isNewUser,
      },
    });

    return {
      college,
      ownerUserId,
      invited: isNewUser,
    };
  } catch (err) {
    if (createdCollegeId) {
      await adminClient.from("colleges").delete().eq("id", createdCollegeId);
    }
    throw err;
  }
}

/**
 * Removes a super admin, refusing if they are the last remaining super admin.
 */
export async function removeSuperAdmin(
  adminClient: SupabaseClient,
  targetUserId: string
): Promise<void> {
  const { data: admins, error } = await adminClient
    .from("platform_admins")
    .select("user_id");

  if (error) {
    throw new Error(error.message);
  }

  const list = admins || [];
  if (!list.some((a: { user_id: string }) => a.user_id === targetUserId)) {
    throw new Error("Super admin not found.");
  }

  if (list.length <= 1) {
    throw new Error("Cannot remove the last super admin.");
  }

  const { error: delErr } = await adminClient
    .from("platform_admins")
    .delete()
    .eq("user_id", targetUserId);

  if (delErr) {
    throw new Error(delErr.message);
  }
}
