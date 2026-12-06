import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient, createServerSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";
import { checkCollegeFeature } from "@/lib/subscriptions";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const featureCheck = await checkCollegeFeature(supabase, ctx.collegeId, "customBranding");
    if (!featureCheck.allowed) {
      return NextResponse.json(
        {
          error: `Custom college logo & letterhead require the ${featureCheck.requiredPlan} or Unlimited plan.`,
          requiredPlan: featureCheck.requiredPlan,
          upgradeUrl: "/owner/more/subscription",
        },
        { status: 403 }
      );
    }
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
    const objectPath = `${ctx.collegeId}/logo-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("college-assets")
      .upload(objectPath, buffer, {
        contentType: file.type || "image/png",
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const { error: updateErr } = await admin
      .from("colleges")
      .update({ logo_path: objectPath })
      .eq("id", ctx.collegeId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    const logoUrl = await getSignedAssetUrl(admin, objectPath);
    return NextResponse.json({ logoPath: objectPath, logoUrl });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to upload logo." }, { status: 500 });
  }
}
