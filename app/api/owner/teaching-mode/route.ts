import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  verifyApiAuth,
  SESSION_COOKIE_NAME,
  invalidateRoleCache,
  invalidateSessionCache,
} from "@/lib/auth";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { invalidatePublicSiteDataCache } from "@/lib/public-data";

const TeachingModeSchema = z.object({
  isTeacher: z.boolean(),
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  subjects: z.array(z.string().trim()).optional(),
});

/**
 * GET /api/owner/teaching-mode
 * Returns whether the authenticated owner also has teaching mode enabled and their teacher profile details.
 */
export async function GET(request: NextRequest) {
  const { user, errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const uid = user!.uid;
    const [userDoc, teacherDoc] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      adminDb.collection("teachers").doc(uid).get(),
    ]);

    const userData = userDoc.exists ? userDoc.data() : {};
    const teacherData = teacherDoc.exists ? teacherDoc.data() : {};

    const isTeacher = userData?.isTeacher === true || user!.isTeacher === true;
    const teacherName =
      teacherData?.name ||
      userData?.name ||
      user!.displayName ||
      user!.email.split("@")[0] ||
      "Owner";

    return NextResponse.json({
      isTeacher,
      teacherName,
      phone: teacherData?.phone || "",
      subjects: Array.isArray(teacherData?.subjects) ? teacherData.subjects : [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load teaching mode status." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/owner/teaching-mode
 * Enables or disables teaching mode for the authenticated owner.
 * When enabled, activates a teachers/{uid} profile and sets custom claim isTeacher=true.
 * When disabled, marks teachers/{uid} inactive without deleting historical records.
 */
export async function POST(request: NextRequest) {
  const { user, errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = TeachingModeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload." },
        { status: 400 }
      );
    }

    const uid = user!.uid;
    const { isTeacher, name, phone, subjects } = parsed.data;
    const now = new Date().toISOString();

    // 1. Update users/{uid}
    await adminDb.collection("users").doc(uid).set(
      {
        uid,
        email: user!.email,
        role: "owner",
        isTeacher,
        updatedAt: now,
      },
      { merge: true }
    );

    // 2. Update Firebase Auth custom claims
    await adminAuth.setCustomUserClaims(uid, {
      role: "owner",
      isTeacher,
    });

    // 3. Activate or deactivate teachers/{uid}
    const teacherRef = adminDb.collection("teachers").doc(uid);
    const existingTeacher = await teacherRef.get();

    if (isTeacher) {
      const resolvedName =
        name ||
        existingTeacher.data()?.name ||
        user!.displayName ||
        user!.email.split("@")[0] ||
        "Owner";

      await teacherRef.set(
        {
          id: uid,
          name: resolvedName,
          email: user!.email,
          active: true,
          isOwner: true,
          ...(phone !== undefined ? { phone } : {}),
          ...(subjects !== undefined ? { subjects } : {}),
          createdAt: existingTeacher.exists ? existingTeacher.data()?.createdAt || now : now,
          updatedAt: now,
        },
        { merge: true }
      );
    } else if (existingTeacher.exists) {
      await teacherRef.set(
        {
          active: false,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    // 4. Invalidate server caches
    invalidateRoleCache(uid);
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (sessionCookie) {
      invalidateSessionCache(sessionCookie);
    }
    invalidatePublicSiteDataCache();

    return NextResponse.json({
      status: "ok",
      isTeacher,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update teaching mode." },
      { status: 500 }
    );
  }
}
