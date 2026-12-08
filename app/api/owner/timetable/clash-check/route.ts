import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DateRegex, TimeRegex } from "@/lib/timetable";

const ClashCheckSchema = z.object({
  classId: z.string().uuid("Valid class ID is required."),
  weekday: z.number().int().min(0).max(6).optional(),
  startTime: z.string().regex(TimeRegex, "Start time must be HH:mm."),
  endTime: z.string().regex(TimeRegex, "End time must be HH:mm."),
  validFrom: z.string().regex(DateRegex).optional(),
  validTo: z.string().regex(DateRegex).optional(),
  sessionDate: z.string().regex(DateRegex).optional(),
  specificDate: z.string().regex(DateRegex).optional(),
  excludeSlotId: z.string().uuid().optional(),
  slotId: z.string().uuid().optional(),
  excludeSessionId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = ClashCheckSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid clash check payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: cls } = await supabase
      .from("classes")
      .select("id, teacher_id")
      .eq("college_id", ctx.collegeId)
      .eq("id", d.classId)
      .maybeSingle();

    if (!cls) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const sessionDate = d.sessionDate ?? d.specificDate ?? null;
    const excludeSlotId = d.excludeSlotId ?? d.slotId ?? null;
    const weekday =
      d.weekday ??
      (sessionDate ? new Date(`${sessionDate}T00:00:00Z`).getUTCDay() : 0);

    const { data: clash, error } = await supabase.rpc("check_schedule_clash", {
      p_college_id: ctx.collegeId,
      p_class_id: d.classId,
      p_teacher_id: cls.teacher_id,
      p_weekday: weekday,
      p_start_time: d.startTime,
      p_end_time: d.endTime,
      p_valid_from: d.validFrom ?? null,
      p_valid_to: d.validTo ?? null,
      p_session_date: sessionDate,
      p_exclude_slot_id: excludeSlotId,
      p_exclude_session_id: d.excludeSessionId ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      hasClash: Boolean(clash?.has_clash),
      message: clash?.message ?? undefined,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Clash check failed." }, { status: 500 });
  }
}
