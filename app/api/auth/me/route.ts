import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ACTIVE_COLLEGE_COOKIE_NAME,
  AuthError,
  getSessionUser,
  requireCollegeRole,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const sessionUser = await getSessionUser(supabase);

  if (!sessionUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data: adminRow } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", sessionUser.userId)
    .maybeSingle();

  const { data: memberships } = await supabase
    .from("memberships")
    .select("college_id, role, active, colleges!inner(id, name, logo_path, status)")
    .eq("user_id", sessionUser.userId)
    .eq("active", true)
    .eq("colleges.status", "active");

  const activeMemberships = (memberships || []).map((m: any) => ({
    collegeId: m.college_id,
    role: m.role,
    collegeName: m.colleges?.name || "",
    collegeLogoPath: m.colleges?.logo_path || null,
  }));

  const cookieCollegeId = request.cookies.get(ACTIVE_COLLEGE_COOKIE_NAME)?.value;
  let activeContext = null;

  if (cookieCollegeId) {
    try {
      activeContext = await requireCollegeRole(["owner", "teacher"], {
        collegeIdCookie: cookieCollegeId,
        supabase,
      });
    } catch (err) {
      if (!(err instanceof AuthError)) {
        throw err;
      }
    }
  }

  // Generate signed URL for logo if logo_path is stored in college-assets
  let collegeLogoUrl: string | null = null;
  if (activeContext?.collegeLogoPath) {
    const { data: signed } = await supabase.storage
      .from("college-assets")
      .createSignedUrl(activeContext.collegeLogoPath, 60 * 60);
    collegeLogoUrl = signed?.signedUrl || null;
  }

  return NextResponse.json({
    authenticated: true,
    isSuperAdmin: Boolean(adminRow),
    user: activeContext
      ? {
          uid: activeContext.userId,
          email: activeContext.email,
          role: activeContext.role,
          collegeId: activeContext.collegeId,
          teacherId: activeContext.teacherId,
          collegeName: activeContext.collegeName,
          collegeLogoPath: activeContext.collegeLogoPath,
          collegeLogoUrl,
          isTeacher: activeContext.teacherId !== null || activeContext.role === "teacher",
        }
      : {
          uid: sessionUser.userId,
          email: sessionUser.email,
          fullName: sessionUser.fullName,
        },
    memberships: activeMemberships,
    hasMultipleMemberships: new Set(activeMemberships.map((m) => m.collegeId)).size > 1,
  });
}
