import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";

/**
 * POST /api/owner/teachers/photo
 * Uploads a teacher photo to the private `college-assets` bucket under `{collegeId}/teachers/...`
 * and returns both `photoPath` and a short-lived signed `photoUrl`.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No photo file provided." }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Image file must be under 5MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = (file.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]/g, "");
    const objectPath = `${ctx.collegeId}/teachers/${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 9)}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("college-assets")
      .upload(objectPath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const photoUrl = await getSignedAssetUrl(supabase, objectPath);
    return NextResponse.json({ photoPath: objectPath, photoUrl });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to upload photo." }, { status: 500 });
  }
}
