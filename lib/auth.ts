import { cookies, headers } from "next/headers.js";
import { NextResponse, type NextRequest } from "next/server.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient, createServerSupabaseClient } from "./supabase/server.ts";
import type { AuthUser, UserRole } from "../types/index.ts";
import type { AccessState } from "./subscriptions.ts";
import { extractCollegeSlugFromHost } from "./tenant-domain.ts";

export const ACTIVE_COLLEGE_COOKIE_NAME = "tcm_college";
export const ACTIVE_COLLEGE_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export interface SessionUser {
  userId: string;
  email: string;
  fullName: string;
}

export interface CollegeAuthContext {
  userId: string;
  email: string;
  collegeId: string;
  role: UserRole;
  teacherId: string | null;
  collegeName: string;
  collegeLogoPath: string | null;
  accessState?: AccessState;
}

/**
 * Returns the authenticated Supabase user from SSR cookies, or null if unauthenticated.
 */
export async function getSessionUser(
  supabaseClient?: SupabaseClient
): Promise<SessionUser | null> {
  const supabase = supabaseClient ?? (await createServerSupabaseClient());
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email || "",
    fullName:
      (user.user_metadata?.full_name as string | undefined) ||
      user.email ||
      "",
  };
}

/**
 * Requires an authenticated platform super admin (present in platform_admins).
 * Throws AuthError(401) if unauthenticated or AuthError(403) if not a super admin.
 */
export async function requireSuperAdmin(
  supabaseClient?: SupabaseClient
): Promise<SessionUser & { isSuperAdmin: true }> {
  const supabase = supabaseClient ?? (await createServerSupabaseClient());
  const sessionUser = await getSessionUser(supabase);
  if (!sessionUser) {
    throw new AuthError(401, "Authentication required.");
  }

  const { data: adminRow, error } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", sessionUser.userId)
    .maybeSingle();

  if (error || !adminRow) {
    throw new AuthError(403, "Forbidden: super admin access required.");
  }

  return {
    ...sessionUser,
    isSuperAdmin: true,
  };
}

/**
 * Reads the active college from the httpOnly cookie, verifies active membership
 * and active college status on EVERY request, and returns:
 * { userId, collegeId, role, teacherId, collegeName, collegeLogoPath }.
 */
export async function requireCollegeRole(
  roles: UserRole[],
  options?: {
    collegeIdCookie?: string;
    supabase?: SupabaseClient;
    allowLockedOrSuspended?: boolean;
  }
): Promise<CollegeAuthContext> {
  const supabase = options?.supabase ?? (await createServerSupabaseClient());
  const sessionUser = await getSessionUser(supabase);
  if (!sessionUser) {
    throw new AuthError(401, "Authentication required.");
  }

  let activeCollegeId = options?.collegeIdCookie;
  if (activeCollegeId === undefined) {
    const cookieStore = await cookies();
    activeCollegeId = cookieStore.get(ACTIVE_COLLEGE_COOKIE_NAME)?.value;
  }

  if (!activeCollegeId) {
    throw new AuthError(403, "No active college selected.");
  }

  // Verify membership for this exact user + college + allowed roles
  const { data: memberships, error: memError } = await supabase
    .from("memberships")
    .select("id, role, active, college_id")
    .eq("user_id", sessionUser.userId)
    .eq("college_id", activeCollegeId)
    .eq("active", true)
    .in("role", roles);

  if (memError || !memberships || memberships.length === 0) {
    throw new AuthError(
      403,
      "Forbidden: you do not have an active membership with the required role for this college."
    );
  }

  // Prefer owner if user holds multiple roles in the same college and both are allowed
  const chosenMembership =
    memberships.find((m) => m.role === "owner") || memberships[0];

  // Check college status on EVERY request (suspended colleges are refused)
  const collegeReader =
    options?.allowLockedOrSuspended && !options?.supabase
      ? createAdminSupabaseClient()
      : supabase;
  const { data: college, error: colError } = await collegeReader
    .from("colleges")
    .select("id, name, slug, logo_path, status")
    .eq("id", activeCollegeId)
    .maybeSingle();

  if (colError || !college) {
    throw new AuthError(403, "College not found or inaccessible.");
  }

  // If accessed via a college subdomain, verify the active college matches the subdomain slug
  try {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    const subdomainSlug = extractCollegeSlugFromHost(host);
    if (subdomainSlug && college.slug && college.slug !== subdomainSlug) {
      throw new AuthError(403, "Active college does not match this subdomain.");
    }
  } catch (hdrErr) {
    if (hdrErr instanceof AuthError) {
      throw hdrErr;
    }
    // Outside a Next.js request context (e.g. unit tests)
  }

  let accessState: AccessState | undefined;
  if (typeof (supabase as any).rpc === "function") {
    const { data: state } = await (supabase as any).rpc("college_access_state", {
      p_college_id: activeCollegeId,
    });
    if (typeof state === "string") {
      accessState = state as AccessState;
    }
  }

  if (!options?.allowLockedOrSuspended) {
    if (college.status !== "active" || accessState === "suspended") {
      throw new AuthError(403, "This college is currently suspended.");
    }
    if (accessState === "locked") {
      throw new AuthError(
        403,
        "Your college subscription has expired and is currently locked. Please renew from More → Subscription."
      );
    }
  }

  // Resolve teacherId if the user has a teacher record in this college
  let teacherId: string | null = null;
  const { data: teacherRow } = await supabase
    .from("teachers")
    .select("id")
    .eq("college_id", activeCollegeId)
    .eq("user_id", sessionUser.userId)
    .eq("active", true)
    .maybeSingle();

  if (teacherRow?.id) {
    teacherId = teacherRow.id;
  }

  return {
    userId: sessionUser.userId,
    email: sessionUser.email,
    collegeId: activeCollegeId,
    role: chosenMembership.role as UserRole,
    teacherId,
    collegeName: college.name,
    collegeLogoPath: college.logo_path ?? null,
    accessState,
  };
}

/**
 * Helper for API route handlers that returns { user, errorResponse }.
 * Delegates strictly to requireCollegeRole() so every API request checks
 * Supabase session, active college cookie, membership, and college status.
 */
export async function verifyApiAuth(
  request: NextRequest,
  allowedRoles: UserRole[] = ["owner", "teacher"]
): Promise<{ user: (AuthUser & { collegeId: string; teacherId?: string }) | null; errorResponse: NextResponse | null }> {
  try {
    const cookieCollegeId = request.cookies.get(ACTIVE_COLLEGE_COOKIE_NAME)?.value;
    const ctx = await requireCollegeRole(allowedRoles, {
      collegeIdCookie: cookieCollegeId,
    });

    return {
      user: {
        uid: ctx.userId,
        email: ctx.email,
        role: ctx.role,
        collegeId: ctx.collegeId,
        teacherId: ctx.teacherId ?? undefined,
        isTeacher: ctx.teacherId !== null || ctx.role === "teacher",
      },
      errorResponse: null,
    };
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        user: null,
        errorResponse: NextResponse.json({ error: err.message }, { status: err.status }),
      };
    }
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Authentication failed." }, { status: 401 }),
    };
  }
}
