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
    const { id: requestId } = await params;
    const admin = createAdminSupabaseClient();

    const { data: logRow } = await admin
      .from("audit_log")
      .select("id, college_id")
      .eq("id", requestId)
      .maybeSingle();

    if (!logRow) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    await admin.from("audit_log").insert({
      college_id: logRow.college_id,
      who: adminUser.userId,
      action: "platform_subscription_request_dismissed",
      after: {
        request_id: requestId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to dismiss request." }, { status: 500 });
  }
}
