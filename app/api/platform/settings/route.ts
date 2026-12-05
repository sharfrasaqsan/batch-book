import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { DEFAULT_BANK_DETAILS } from "@/content/pricing";

export const dynamic = "force-dynamic";

const UpdateSettingsSchema = z.object({
  businessName: z.string().trim().min(2).optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().email().or(z.literal("")).optional(),
  bankDetails: z.string().trim().optional(),
  trialDays: z.number().int().min(0).max(365).optional(),
  graceDays: z.number().int().min(0).max(90).optional(),
  reminderDays: z
    .string()
    .trim()
    .regex(/^\d+(,\d+)*$/, "Reminder days must be comma-separated integers (e.g. 7,3,1).")
    .optional(),
});

async function getPlatformLogoUrl(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  logoPath: string | null | undefined
): Promise<string | null> {
  if (!logoPath) return null;
  const { data } = await admin.storage
    .from("platform-assets")
    .createSignedUrl(logoPath, 3600);
  return data?.signedUrl ?? null;
}

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();

    const { data, error } = await admin
      .from("platform_settings")
      .select(
        "business_name, address, phone, email, logo_path, bank_details, trial_days, grace_days, reminder_days"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const row = data || {
      business_name: "Tutorial College Manager",
      address: "",
      phone: "",
      email: "",
      logo_path: null,
      bank_details: "",
      trial_days: 14,
      grace_days: 7,
      reminder_days: "7,3,1",
    };

    const logoUrl = await getPlatformLogoUrl(admin, row.logo_path);

    return NextResponse.json({
      settings: {
        businessName: row.business_name,
        address: row.address,
        phone: row.phone,
        email: row.email,
        logoPath: row.logo_path,
        logoUrl,
        bankDetails: row.bank_details?.trim() || DEFAULT_BANK_DETAILS,
        trialDays: row.trial_days,
        graceDays: row.grace_days,
        reminderDays: row.reminder_days,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load platform settings." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const adminUser = await requireSuperAdmin();
    const body = await request.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.businessName !== undefined) updates.business_name = parsed.data.businessName;
    if (parsed.data.address !== undefined) updates.address = parsed.data.address;
    if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone;
    if (parsed.data.email !== undefined) updates.email = parsed.data.email;
    if (parsed.data.bankDetails !== undefined) updates.bank_details = parsed.data.bankDetails;
    if (parsed.data.trialDays !== undefined) updates.trial_days = parsed.data.trialDays;
    if (parsed.data.graceDays !== undefined) updates.grace_days = parsed.data.graceDays;
    if (parsed.data.reminderDays !== undefined) updates.reminder_days = parsed.data.reminderDays;

    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from("platform_settings")
      .upsert({ id: 1, ...updates }, { onConflict: "id" })
      .select(
        "business_name, address, phone, email, logo_path, bank_details, trial_days, grace_days, reminder_days"
      )
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Failed to save settings." },
        { status: 400 }
      );
    }

    await admin.from("audit_log").insert({
      college_id: null,
      who: adminUser.userId,
      action: "platform_update_billing_settings",
      after: updates,
    });

    const logoUrl = await getPlatformLogoUrl(admin, updated.logo_path);

    return NextResponse.json({
      settings: {
        businessName: updated.business_name,
        address: updated.address,
        phone: updated.phone,
        email: updated.email,
        logoPath: updated.logo_path,
        logoUrl,
        bankDetails: updated.bank_details,
        trialDays: updated.trial_days,
        graceDays: updated.grace_days,
        reminderDays: updated.reminder_days,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save platform settings." }, { status: 500 });
  }
}
