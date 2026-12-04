import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const SubscribeSchema = z.object({
  endpoint: z.string().url("Valid push subscription endpoint is required."),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();

    const body = await request.json();
    const parsed = SubscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid push subscription." },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        college_id: ctx.collegeId,
        user_id: ctx.userId,
        endpoint: parsed.data.endpoint,
        keys: parsed.data.keys,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save push subscription." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json().catch(() => ({}));
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : null;

    if (!endpoint) {
      return NextResponse.json({ error: "endpoint is required." }, { status: 400 });
    }

    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("college_id", ctx.collegeId)
      .eq("user_id", ctx.userId)
      .eq("endpoint", endpoint);

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to remove push subscription." }, { status: 500 });
  }
}
