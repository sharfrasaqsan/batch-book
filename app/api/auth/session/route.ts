import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ACTIVE_COLLEGE_COOKIE_MAX_AGE,
  ACTIVE_COLLEGE_COOKIE_NAME,
  getSessionUser,
} from "@/lib/auth";
import {
  buildCollegePublicUrl,
  extractCollegeSlugFromHost,
  isRootDomainHost,
} from "@/lib/tenant-domain";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/session
 * Called immediately after Supabase email+password sign-in.
 * Determines destination:
 *   - super_admin -> /platform
 *   - 1 active membership in an active college -> sets tcm_college cookie -> /owner or /teacher
 *   - >1 active memberships -> /choose-college
 *   - 0 active memberships -> 403
 */
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const sessionUser = await getSessionUser(supabase);

  if (!sessionUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const subdomainSlug = extractCollegeSlugFromHost(host);

  // 1. Check platform super admin (only on root domain, never on college subdomains)
  if (!subdomainSlug) {
    const { data: adminRow } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", sessionUser.userId)
      .maybeSingle();

    if (adminRow) {
      return NextResponse.json({
        status: "ok",
        isSuperAdmin: true,
        redirectTo: "/platform",
      });
    }
  }

  // 2. Load active memberships for active colleges
  const { data: memberships, error } = await supabase
    .from("memberships")
    .select("college_id, role, active, colleges!inner(id, name, slug, logo_path, status)")
    .eq("user_id", sessionUser.userId)
    .eq("active", true)
    .eq("colleges.status", "active");

  if (error) {
    return NextResponse.json(
      { error: "Unable to verify college memberships." },
      { status: 500 }
    );
  }

  const activeList = memberships || [];

  // If NEXT_PUBLIC_ROOT_DOMAIN is configured and the user signs in on the main root domain,
  // only Platform Super Admins are allowed here; owners & teachers must use their college subdomain.
  if (!subdomainSlug && isRootDomainHost(host)) {
    const uniqueSlugs = Array.from(
      new Set(
        activeList
          .map((m) => (Array.isArray(m.colleges) ? m.colleges[0]?.slug : (m.colleges as any)?.slug))
          .filter((s): s is string => Boolean(s))
      )
    );
    await supabase.auth.signOut();
    const hint =
      uniqueSlugs.length === 1
        ? ` Please sign in at ${buildCollegePublicUrl(uniqueSlugs[0])}/login`
        : " Please sign in through your college's subdomain URL.";
    return NextResponse.json(
      {
        error: `Main portal login is reserved for Platform Super Admins.${hint}`,
      },
      { status: 403 }
    );
  }

  const scopedList = subdomainSlug
    ? activeList.filter((m) => {
        const col = Array.isArray(m.colleges) ? m.colleges[0] : m.colleges;
        return col?.slug === subdomainSlug;
      })
    : activeList;

  if (scopedList.length === 0) {
    return NextResponse.json(
      {
        error: subdomainSlug
          ? "You do not have an active membership for this college."
          : "No active college membership found, or your college is currently suspended.",
      },
      { status: 403 }
    );
  }

  // Unique colleges the user belongs to
  const uniqueColleges = new Set(scopedList.map((m) => m.college_id));

  if (uniqueColleges.size === 1) {
    const preferred =
      scopedList.find((m) => m.role === "owner") || scopedList[0];
    const targetUrl = preferred.role === "owner" ? "/owner" : "/teacher";

    const response = NextResponse.json({
      status: "ok",
      collegeId: preferred.college_id,
      role: preferred.role,
      redirectTo: targetUrl,
    });

    response.cookies.set(ACTIVE_COLLEGE_COOKIE_NAME, preferred.college_id, {
      maxAge: ACTIVE_COLLEGE_COOKIE_MAX_AGE,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax",
    });

    return response;
  }

  // Multiple colleges -> let user choose
  return NextResponse.json({
    status: "ok",
    redirectTo: "/choose-college",
    collegeCount: uniqueColleges.size,
  });
}
