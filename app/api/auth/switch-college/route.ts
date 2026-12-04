import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ACTIVE_COLLEGE_COOKIE_MAX_AGE,
  ACTIVE_COLLEGE_COOKIE_NAME,
  getSessionUser,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const SwitchCollegeSchema = z.object({
  collegeId: z.string().uuid("Invalid college ID."),
  role: z.enum(["owner", "teacher"]).optional(),
});

/**
 * POST /api/auth/switch-college
 * Validates that the signed-in user has an active membership in an active college,
 * sets the httpOnly tcm_college cookie, and returns the portal redirect path.
 */
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const sessionUser = await getSessionUser(supabase);
  if (!sessionUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = SwitchCollegeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid college selection." }, { status: 400 });
  }

  const { collegeId, role } = parsed.data;

  let query = supabase
    .from("memberships")
    .select("college_id, role, active, colleges!inner(id, name, status)")
    .eq("user_id", sessionUser.userId)
    .eq("college_id", collegeId)
    .eq("active", true)
    .eq("colleges.status", "active");

  if (role) {
    query = query.eq("role", role);
  }

  const { data: rows, error } = await query;
  if (error || !rows || rows.length === 0) {
    return NextResponse.json(
      { error: "You do not have active access to this college." },
      { status: 403 }
    );
  }

  const chosen = rows.find((r) => r.role === "owner") || rows[0];
  const redirectTo = chosen.role === "owner" ? "/owner" : "/teacher";

  const response = NextResponse.json({
    ok: true,
    collegeId: chosen.college_id,
    role: chosen.role,
    redirectTo,
  });

  response.cookies.set(ACTIVE_COLLEGE_COOKIE_NAME, chosen.college_id, {
    maxAge: ACTIVE_COLLEGE_COOKIE_MAX_AGE,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    sameSite: "lax",
  });

  return response;
}
