import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const InstitutionSchema = z.object({
  timezone: z.string().trim().min(1).default("Asia/Colombo"),
  maxRooms: z.coerce.number().int().min(1).max(20).optional(),
  roomCount: z.coerce.number().int().min(1).max(20).optional(),
});

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const { data: col } = await supabase
      .from("colleges")
      .select("timezone, room_count")
      .eq("id", ctx.collegeId)
      .single();

    const roomCount = col?.room_count ?? 3;
    return NextResponse.json({
      currency: "LKR (Rupee)",
      timezone: col?.timezone || "Asia/Colombo",
      maxRooms: roomCount,
      roomCount,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load institution settings." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json();
    const parsed = InstitutionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid institution settings." },
        { status: 400 }
      );
    }

    const nextRooms = parsed.data.roomCount ?? parsed.data.maxRooms;
    const updatePayload: { timezone: string; room_count?: number } = {
      timezone: parsed.data.timezone,
    };
    if (nextRooms !== undefined) {
      updatePayload.room_count = nextRooms;
    }

    const { data: updated, error } = await supabase
      .from("colleges")
      .update(updatePayload)
      .eq("id", ctx.collegeId)
      .select("timezone, room_count")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const roomCount = updated?.room_count ?? nextRooms ?? 3;
    return NextResponse.json({
      success: true,
      currency: "LKR (Rupee)",
      timezone: updated?.timezone || parsed.data.timezone,
      maxRooms: roomCount,
      roomCount,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save institution settings." }, { status: 500 });
  }
}
