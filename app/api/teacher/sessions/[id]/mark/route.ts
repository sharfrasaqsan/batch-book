import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const MarkSessionSchema = z.object({
  status: z.enum(["held", "missed"]),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    await requireCollegeRole(["teacher", "owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const body = await request.json();
    const parsed = MarkSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status must be 'held' or 'missed'." },
        { status: 400 }
      );
    }

    const { data: session, error } = await supabase.rpc("mark_session", {
      p_session_id: id,
      p_status: parsed.data.status,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, session });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to mark session." }, { status: 500 });
  }
}
