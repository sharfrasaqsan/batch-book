import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UpdateSlotSchema } from "@/lib/timetable";
import { formatTimeRange, getWeekdayName } from "@/lib/dates";
import { notifyCollegeOwners } from "@/lib/db/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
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

    if (ctx.role === "teacher") {
      const { data: slot } = await supabase
        .from("slots")
        .select("classes(name, teachers(full_name))")
        .eq("college_id", ctx.collegeId)
        .eq("id", id)
        .maybeSingle();

      const teacherName = (slot as any)?.classes?.teachers?.full_name || "A teacher";
      const className = (slot as any)?.classes?.name || "a class";
      const timeStr = `${getWeekdayName(d.weekday)} ${formatTimeRange(d.startTime, d.endTime)}`;
      await notifyCollegeOwners(
        ctx.collegeId,
        "Teacher Updated Timetable Slot",
        `${teacherName} changed ${className}: ${timeStr}.`,
        "/owner/timetable"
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
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const { data: slot } = await supabase
      .from("slots")
      .select("id, weekday, start_time, end_time, classes!inner(name, teacher_id, teachers(full_name))")
      .eq("college_id", ctx.collegeId)
      .eq("id", id)
      .maybeSingle();

    if (!slot) {
      return NextResponse.json({ error: "Slot not found." }, { status: 404 });
    }

    const slotTeacherId = (slot as any).classes?.teacher_id;
    if (ctx.role !== "owner" && ctx.teacherId !== slotTeacherId) {
      return NextResponse.json(
        { error: "Unauthorized: you can only delete your own timetable slots." },
        { status: 403 }
      );
    }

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

    if (ctx.role === "teacher") {
      const teacherName = (slot as any).classes?.teachers?.full_name || "A teacher";
      const className = (slot as any).classes?.name || "a class";
      const timeStr = `${getWeekdayName(slot.weekday)} ${formatTimeRange(
        String(slot.start_time).slice(0, 5),
        String(slot.end_time).slice(0, 5)
      )}`;
      await notifyCollegeOwners(
        ctx.collegeId,
        "Teacher Deleted Timetable Slot",
        `${teacherName} removed ${className}: ${timeStr}.`,
        "/owner/timetable"
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete slot." }, { status: 500 });
  }
}
