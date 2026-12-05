import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { notify } from "@/lib/db/notifications";

export const dynamic = "force-dynamic";

const IHavePaidSchema = z.object({
  planId: z.string().trim().max(80).optional().default(""),
  planName: z.string().trim().max(80).optional().default(""),
  billingCycle: z.enum(["monthly", "yearly"]).optional(),
  amount: z.coerce.number().finite().positive().optional(),
  paidOn: z.string().trim().max(20).optional().default(""),
  reference: z.string().trim().max(120).optional().default(""),
  note: z.string().trim().max(300).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"], { allowLockedOrSuspended: true });
    const body = await request.json().catch(() => ({}));
    const parsed = IHavePaidSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: superAdmins } = await admin
      .from("platform_admins")
      .select("user_id");

    const refText = parsed.data.reference ? ` (Ref: ${parsed.data.reference})` : "";
    const planText = parsed.data.planName
      ? ` for ${parsed.data.planName}${parsed.data.billingCycle ? ` (${parsed.data.billingCycle})` : ""}`
      : "";
    const amountText = parsed.data.amount ? ` of LKR ${parsed.data.amount.toLocaleString("en-LK")}` : "";
    const msg = `${ctx.collegeName} owner (${ctx.email}) reported a bank transfer${amountText}${planText}${refText}. Please verify and record it.`;

    await Promise.all(
      (superAdmins || []).map((sa) =>
        notify(
          sa.user_id,
          ctx.collegeId,
          `Payment Notice: ${ctx.collegeName}`,
          msg,
          `/platform/colleges/${ctx.collegeId}`
        )
      )
    );

    // Note: Intentionally does NOT change subscription status until super admin verifies & records payment.
    await admin.from("audit_log").insert({
      college_id: ctx.collegeId,
      who: ctx.userId,
      action: "platform_owner_i_have_paid",
      after: {
        owner_email: ctx.email,
        plan_id: parsed.data.planId || null,
        plan_name: parsed.data.planName || null,
        billing_cycle: parsed.data.billingCycle || null,
        amount: parsed.data.amount ?? null,
        paid_on: parsed.data.paidOn || null,
        reference: parsed.data.reference,
        note: parsed.data.note,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Super admin has been notified. Access will update once payment is verified.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to send payment notice." }, { status: 500 });
  }
}
