import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const StageSchema = z.object({
  stage: z.enum(["new", "in_progress", "resolved", "won", "lost"]),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: messageId } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = StageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid stage." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: logRow } = await admin
      .from("audit_log")
      .select("id")
      .eq("id", messageId)
      .maybeSingle();

    if (!logRow) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    await admin.from("audit_log").insert({
      college_id: null,
      who: adminUser.userId,
      action: "platform_message_stage",
      after: {
        message_id: messageId,
        stage: parsed.data.stage,
      },
    });

    return NextResponse.json({ success: true, stage: parsed.data.stage });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update message stage." }, { status: 500 });
  }
}
