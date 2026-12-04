import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UpdateSlotSchema } from "@/lib/timetable";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const body = await request.json();
    const parsed = UpdateSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid slot update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const validFrom = d.validFrom || d.specificDate || new Date().toISOString().slice(0, 10);
    const validTo = d.validTo || d.specificDate || validFrom;

    const { data: result, error } = await supabase.rpc("update_slot", {
      p_college_id: ctx.collegeId,
      p_slot_id: id,
      p_weekday: d.weekday,
      p_start_time: d.startTime,
      p_end_time: d.endTime,
      p_valid_from: validFrom,
      p_valid_to: validTo,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!result?.ok) {
      return NextResponse.json(
        { error: result?.message || "Schedule clash detected.", hasClash: Boolean(result?.clash) },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      slotId: result.slot_id,
      sessionsCreated: result.sessions_created,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update slot." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  return PUT(request, context);
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const today = new Date().toISOString().slice(0, 10);

    await supabase
      .from("sessions")
      .delete()
      .eq("college_id", ctx.collegeId)
      .eq("slot_id", id)
      .eq("status", "scheduled")
      .gte("session_date", today);

    const { error } = await supabase
      .from("slots")
      .delete()
      .eq("college_id", ctx.collegeId)
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete slot." }, { status: 500 });
  }
}
