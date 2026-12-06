import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CreatePlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name is required."),
  priceMonthly: z.number().nonnegative(),
  priceYearly: z.number().nonnegative(),
  priceOneTime: z.number().nonnegative().nullable().optional(),
  oneTimeTermMonths: z.number().int().positive().nullable().optional(),
  maxStudents: z.number().int().positive().nullable().optional(),
  active: z.boolean().default(true),
  sort: z.number().int().default(0),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("plans")
      .select(
        "id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students, active, sort, created_at"
      )
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      plans: (data || []).map((p) => ({
        id: p.id,
        name: p.name,
        priceMonthly: Number(p.price_monthly),
        priceYearly: Number(p.price_yearly),
        priceOneTime: p.price_one_time !== null ? Number(p.price_one_time) : null,
        oneTimeTermMonths: p.one_time_term_months ?? null,
        maxStudents: p.max_students,
        active: p.active,
        sort: p.sort,
        createdAt: p.created_at,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load plans." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminUser = await requireSuperAdmin();
    const body = await request.json();
    const parsed = CreatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan payload." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const d = parsed.data;
    const { data: created, error } = await admin
      .from("plans")
      .insert({
        name: d.name,
        price_monthly: d.priceMonthly,
        price_yearly: d.priceYearly,
        price_one_time: d.priceOneTime ?? null,
        one_time_term_months: d.oneTimeTermMonths ?? null,
        max_students: d.maxStudents ?? null,
        active: d.active,
        sort: d.sort,
      })
      .select(
        "id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, max_students, active, sort"
      )
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Failed to create plan." },
        { status: 400 }
      );
    }

    await admin.from("audit_log").insert({
      college_id: null,
      who: adminUser.userId,
      action: "platform_create_plan",
      after: {
        plan_id: created.id,
        name: created.name,
        price_monthly: Number(created.price_monthly),
        price_yearly: Number(created.price_yearly),
        max_students: created.max_students,
      },
    });

    return NextResponse.json(
      {
        plan: {
          id: created.id,
          name: created.name,
          priceMonthly: Number(created.price_monthly),
          priceYearly: Number(created.price_yearly),
          maxStudents: created.max_students,
          active: created.active,
          sort: created.sort,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create plan." }, { status: 500 });
  }
}
