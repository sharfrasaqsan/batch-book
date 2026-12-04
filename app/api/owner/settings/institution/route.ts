import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const InstitutionSchema = z.object({
  timezone: z.string().trim().min(1).default("Asia/Colombo"),
});

export async function GET() {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();

    const { data: col } = await supabase
      .from("colleges")
      .select("timezone")
      .eq("id", ctx.collegeId)
      .single();

    return NextResponse.json({
      currency: "LKR (Rupee)",
      timezone: col?.timezone || "Asia/Colombo",
      maxRooms: 3,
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
      return NextResponse.json({ error: "Invalid timezone." }, { status: 400 });
    }

    const { error } = await supabase
      .from("colleges")
      .update({ timezone: parsed.data.timezone })
      .eq("id", ctx.collegeId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      currency: "LKR (Rupee)",
      timezone: parsed.data.timezone,
      maxRooms: 3,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save institution settings." }, { status: 500 });
  }
}
