import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const UpdatePlanSchema = z.object({
  name: z.string().trim().min(2).optional(),
  priceMonthly: z.number().nonnegative().optional(),
  priceYearly: z.number().nonnegative().optional(),
  priceOneTime: z.number().nonnegative().nullable().optional(),
  oneTimeTermMonths: z.number().int().positive().nullable().optional(),
  maxStudents: z.number().int().positive().nullable().optional(),
  active: z.boolean().optional(),
  sort: z.number().int().optional(),
});

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const adminUser = await requireSuperAdmin();
    const { id } = await params;
    const body = await request.json();
    const parsed = UpdatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan update." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.priceMonthly !== undefined) updates.price_monthly = parsed.data.priceMonthly;
    if (parsed.data.priceYearly !== undefined) updates.price_yearly = parsed.data.priceYearly;
    if (parsed.data.priceOneTime !== undefined) updates.price_one_time = parsed.data.priceOneTime;
    if (parsed.data.oneTimeTermMonths !== undefined) {
      updates.one_time_term_months = parsed.data.oneTimeTermMonths;
    }
    if (parsed.data.maxStudents !== undefined) updates.max_students = parsed.data.maxStudents;
    if (parsed.data.active !== undefined) updates.active = parsed.data.active;
    if (parsed.data.sort !== undefined) updates.sort = parsed.data.sort;

    // Editing a plan NEVER modifies existing college subscription prices.
    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from("plans")
      .update(updates)
      .eq("id", id)
      .select(
        "id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students, active, sort"
      )
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Plan not found." },
        { status: 400 }
      );
    }

    await admin.from("audit_log").insert({
      college_id: null,
      who: adminUser.userId,
      action: "platform_update_plan",
      after: { plan_id: id, ...updates },
    });

    return NextResponse.json({
      plan: {
        id: updated.id,
        name: updated.name,
        priceMonthly: Number(updated.price_monthly),
        priceYearly: Number(updated.price_yearly),
        priceOneTime: updated.price_one_time !== null ? Number(updated.price_one_time) : null,
        oneTimeTermMonths: updated.one_time_term_months ?? null,
        maxStudents: updated.max_students,
        active: updated.active,
        sort: updated.sort,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update plan." }, { status: 500 });
  }
}
