import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const StatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id } = await params;
    const body = await request.json();
    const parsed = StatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from("colleges")
      .update({ status: parsed.data.status })
      .eq("id", id)
      .select("id, name, status")
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || "Status update failed." }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      college_id: id,
      who: adminUser.userId,
      action:
        parsed.data.status === "suspended"
          ? "platform_suspend_college"
          : "platform_reactivate_college",
      after: { status: parsed.data.status },
    });

    return NextResponse.json({ college: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update college status." }, { status: 500 });
  }
}
