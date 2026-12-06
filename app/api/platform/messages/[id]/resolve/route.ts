import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id: messageId } = await params;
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
      action: "platform_message_resolved",
      after: {
        message_id: messageId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to resolve message." }, { status: 500 });
  }
}
