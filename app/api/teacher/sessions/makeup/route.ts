import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DateRegex, TimeRegex } from "@/lib/timetable";
import { monthKeyToDate } from "@/lib/db";

const MakeupSchema = z.object({
  classId: z.string().uuid("Valid class ID is required."),
  date: z.string().regex(DateRegex, "Date must be YYYY-MM-DD."),
  startTime: z.string().regex(TimeRegex, "Start time must be HH:mm."),
  endTime: z.string().regex(TimeRegex, "End time must be HH:mm."),
  countsForMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["teacher", "owner"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = MakeupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid make-up session payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: result, error } = await supabase.rpc("create_makeup_session", {
      p_college_id: ctx.collegeId,
      p_class_id: d.classId,
      p_session_date: d.date,
      p_start_time: d.startTime,
      p_end_time: d.endTime,
      p_counts_for_month: d.countsForMonth ? monthKeyToDate(d.countsForMonth) : null,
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

    return NextResponse.json(
      { success: true, sessionId: result.session_id },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to schedule make-up session." }, { status: 500 });
  }
}
