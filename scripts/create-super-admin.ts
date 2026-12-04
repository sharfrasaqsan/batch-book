/**
 * Creates (or promotes) the first platform super admin from environment variables.
 * Usage:
 *   node --experimental-strip-types scripts/create-super-admin.ts
 *
 * Required env vars:
 *   NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 *   SUPER_ADMIN_EMAIL
 *   SUPER_ADMIN_PASSWORD (required when creating a new user)
 * Optional:
 *   SUPER_ADMIN_NAME (defaults to "Platform Super Admin")
 */
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const fullName = process.env.SUPER_ADMIN_NAME?.trim() || "Platform Super Admin";

  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }
  if (!email) {
    throw new Error("Missing SUPER_ADMIN_EMAIL.");
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: usersList, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  let userId = usersList.users.find(
    (u: { id: string; email?: string }) => (u.email || "").toLowerCase() === email
  )?.id;

  if (!userId) {
    if (!password || password.length < 8) {
      throw new Error("SUPER_ADMIN_PASSWORD (min 8 chars) is required to create a new super admin user.");
    }
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createErr || !created.user) {
      throw createErr || new Error("Failed to create super admin user.");
    }
    userId = created.user.id;
  }

  const { error: profileErr } = await admin.from("profiles").upsert({
    user_id: userId,
    full_name: fullName,
  });
  if (profileErr) throw profileErr;

  const { error: paErr } = await admin.from("platform_admins").upsert({
    user_id: userId,
  });
  if (paErr) throw paErr;

  console.log(`Super admin ready: ${email} (${userId})`);
}

main().catch((err) => {
  console.error("Failed to create super admin:", err);
  process.exit(1);
});
