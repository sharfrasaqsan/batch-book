import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const adminUser = await requireSuperAdmin();
    const admin = createAdminSupabaseClient();
    const formData = await request.formData();
    const file = (formData.get("file") || formData.get("logo")) as File | null;

    if (!file) {
      return NextResponse.json({ error: "No logo file provided." }, { status: 400 });
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Logo must be under 5MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = (file.name.split(".").pop() || "png").replace(/[^a-zA-Z0-9]/g, "");
    const objectPath = `logo-${Date.now()}.${ext}`;

    const { error: uploadErr } = await admin.storage
      .from("platform-assets")
      .upload(objectPath, buffer, {
        contentType: file.type || "image/png",
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const { error: updateErr } = await admin
      .from("platform_settings")
      .upsert({ id: 1, logo_path: objectPath }, { onConflict: "id" });

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: null,
      who: adminUser.userId,
      action: "platform_update_billing_logo",
      after: { logo_path: objectPath },
    });

    const { data: signed } = await admin.storage
      .from("platform-assets")
      .createSignedUrl(objectPath, 3600);

    return NextResponse.json({
      logoPath: objectPath,
      logoUrl: signed?.signedUrl ?? null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to upload platform logo." }, { status: 500 });
  }
}
