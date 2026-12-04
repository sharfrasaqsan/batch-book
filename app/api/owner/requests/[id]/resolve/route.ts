import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const ResolveSchema = z.object({
  decision: z.enum(["approved", "rejected", "approve", "reject"]),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { id } = await params;

    const body = await request.json();
    const parsed = ResolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Decision must be approved or rejected." }, { status: 400 });
    }

    const normalized =
      parsed.data.decision === "approve" || parsed.data.decision === "approved"
        ? "approved"
        : "rejected";

    const { data: updated, error } = await supabase.rpc("approve_correction", {
      p_request_id: id,
      p_decision: normalized,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, request: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to resolve request." }, { status: 500 });
  }
}
