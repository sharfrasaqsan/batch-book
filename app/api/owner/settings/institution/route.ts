import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { getServerCache, setServerCache, deleteServerCache, getSafeApiError } from "@/lib/server-cache";

export interface InstitutionDefaults {
  currency: string;
  timezone: string;
  maxRooms: number;
  updatedAt?: string;
}

const DEFAULT_INSTITUTION: InstitutionDefaults = {
  currency: "LKR (Rupee)",
  timezone: "Asia/Colombo",
  maxRooms: 3,
};

const InstitutionDefaultsSchema = z.object({
  currency: z.string().trim().min(1, "Currency is required").max(40),
  timezone: z.string().trim().min(1, "Timezone is required").max(60),
  maxRooms: z.number().int().min(1, "At least 1 room required").max(50, "Max 50 rooms"),
});

/**
 * GET /api/owner/settings/institution
 * Returns institution defaults (currency, timezone, rooms capacity).
 */
export async function GET(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const cached = getServerCache<InstitutionDefaults>("settings:institution");
    if (cached) {
      return NextResponse.json({ defaults: cached });
    }

    const doc = await adminDb.collection("settings").doc("institution").get();
    if (!doc.exists) {
      setServerCache("settings:institution", DEFAULT_INSTITUTION, 5 * 60 * 1000);
      return NextResponse.json({ defaults: DEFAULT_INSTITUTION });
    }
    const data = doc.data() || {};
    const defaults: InstitutionDefaults = {
      currency: data.currency || DEFAULT_INSTITUTION.currency,
      timezone: data.timezone || DEFAULT_INSTITUTION.timezone,
      maxRooms: typeof data.maxRooms === "number" ? data.maxRooms : DEFAULT_INSTITUTION.maxRooms,
      updatedAt: data.updatedAt,
    };
    setServerCache("settings:institution", defaults, 5 * 60 * 1000);
    return NextResponse.json({ defaults });
  } catch (err) {
    const { status, message } = getSafeApiError(err, "Failed to load institution defaults.");
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * POST /api/owner/settings/institution
 * Updates institution defaults (currency, timezone, rooms capacity).
 */
export async function POST(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = InstitutionDefaultsSchema.safeParse({
      ...body,
      maxRooms: Number(body?.maxRooms),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid institution defaults." },
        { status: 400 }
      );
    }

    const defaults: InstitutionDefaults = {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };

    await adminDb.collection("settings").doc("institution").set(defaults, { merge: true });
    deleteServerCache("settings:institution");

    return NextResponse.json({
      status: "ok",
      defaults,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update institution defaults." },
      { status: 500 }
    );
  }
}
