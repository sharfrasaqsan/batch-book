import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyApiAuth } from "@/lib/auth";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { invalidatePublicSiteDataCache } from "@/lib/public-data";

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(500).optional(),
});

/**
 * GET /api/teacher/profile
 * Returns the authenticated teacher's profile details.
 */
export async function GET(request: NextRequest) {
  const { user, errorResponse } = await verifyApiAuth(request, ["teacher"]);
  if (errorResponse) return errorResponse;

  try {
    const uid = user!.uid;
    const [teacherDoc, userDoc] = await Promise.all([
      adminDb.collection("teachers").doc(uid).get(),
      adminDb.collection("users").doc(uid).get(),
    ]);

    const tData = teacherDoc.exists ? teacherDoc.data() : {};
    const uData = userDoc.exists ? userDoc.data() : {};

    return NextResponse.json({
      profile: {
        uid,
        name: tData?.name || uData?.name || user!.displayName || user!.email.split("@")[0] || "Teacher",
        email: tData?.email || user!.email,
        phone: tData?.phone || "",
        bio: tData?.bio || "",
        subjects: Array.isArray(tData?.subjects) ? tData.subjects : [],
        active: tData?.active !== false,
        isOwner: user!.role === "owner",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load teacher profile." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/teacher/profile
 * Allows an authenticated teacher to update their own display name, phone, and bio.
 */
export async function PUT(request: NextRequest) {
  const { user, errorResponse } = await verifyApiAuth(request, ["teacher"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data." },
        { status: 400 }
      );
    }

    const uid = user!.uid;
    const { name, phone, bio } = parsed.data;
    const now = new Date().toISOString();

    await Promise.all([
      adminDb.collection("teachers").doc(uid).set(
        {
          id: uid,
          name,
          email: user!.email,
          ...(phone !== undefined ? { phone } : {}),
          ...(bio !== undefined ? { bio } : {}),
          updatedAt: now,
        },
        { merge: true }
      ),
      adminDb.collection("users").doc(uid).set(
        {
          name,
          updatedAt: now,
        },
        { merge: true }
      ),
      adminAuth.updateUser(uid, { displayName: name }).catch(() => null),
    ]);

    invalidatePublicSiteDataCache();

    return NextResponse.json({
      status: "ok",
      profile: { name, phone: phone || "", bio: bio || "" },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update profile." },
      { status: 500 }
    );
  }
}
