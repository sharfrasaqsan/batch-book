import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getSignedAssetUrl } from "@/lib/db";
import { extractCollegeSlugFromHost, isRootDomainHost } from "@/lib/tenant-domain";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const slug = extractCollegeSlugFromHost(host);
  const isRootDomain = !slug && isRootDomainHost(host);

  if (!slug) {
    return NextResponse.json({
      isSubdomain: false,
      isRootDomain,
      college: null,
    });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: college } = await admin
      .from("colleges")
      .select("name, slug, logo_path, status")
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();

    if (!college) {
      return NextResponse.json({
        isSubdomain: true,
        isRootDomain: false,
        college: null,
      });
    }

    const logoUrl = await getSignedAssetUrl(admin, college.logo_path);

    return NextResponse.json({
      isSubdomain: true,
      isRootDomain: false,
      college: {
        name: college.name,
        slug: college.slug,
        logoUrl,
      },
    });
  } catch {
    return NextResponse.json({
      isSubdomain: true,
      isRootDomain: false,
      college: null,
    });
  }
}
