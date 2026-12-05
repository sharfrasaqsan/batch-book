import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { MARKETING_PLANS } from "@/content/pricing";

export const dynamic = "force-dynamic";

const SubscriptionRequestSchema = z.object({
  planId: z.string().trim().min(1, "Please select a plan.").max(60),
  billingCycle: z.enum(["monthly", "yearly"]),
  collegeName: z.string().trim().min(2, "Please enter your college name.").max(120),
  ownerName: z.string().trim().min(2, "Please enter your full name.").max(100),
  ownerEmail: z.string().trim().email("Please enter a valid email address.").max(120),
  phone: z.string().trim().min(5, "Please enter a phone or WhatsApp number.").max(40),
  reference: z.string().trim().min(2, "Please enter the bank transfer reference.").max(120),
  paidOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please enter a valid transfer date (YYYY-MM-DD)."),
  amount: z.coerce.number().finite().positive("Transfer amount must be greater than 0."),
  note: z.string().trim().max(400).optional().default(""),
  website: z.string().optional().default(""), // Honeypot
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = SubscriptionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your transfer details." },
        { status: 400 }
      );
    }

    // Silently accept bot honeypot submissions without writing
    if (parsed.data.website.trim().length > 0) {
      return NextResponse.json({
        success: true,
        message: "Bank transfer details received. We will verify and activate your college shortly.",
      });
    }

    const matchedPlan = MARKETING_PLANS.find((p) => p.id === parsed.data.planId);
    const planName = matchedPlan ? matchedPlan.name : parsed.data.planId;

    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("audit_log").insert({
      college_id: null,
      who: parsed.data.ownerEmail,
      action: "platform_subscription_request",
      after: {
        plan_id: parsed.data.planId,
        plan_name: planName,
        billing_cycle: parsed.data.billingCycle,
        payment_method: "bank",
        amount: parsed.data.amount,
        paid_on: parsed.data.paidOn,
        reference: parsed.data.reference,
        college_name: parsed.data.collegeName,
        owner_name: parsed.data.ownerName,
        owner_email: parsed.data.ownerEmail,
        phone: parsed.data.phone,
        note: parsed.data.note,
      },
    });

    if (error) {
      return NextResponse.json(
        { error: "Unable to submit bank transfer details right now." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        reference: parsed.data.reference,
        message: `Bank transfer reference ${parsed.data.reference} received for ${planName} (${parsed.data.billingCycle}). We will verify the payment and email your login details to ${parsed.data.ownerEmail}.`,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to submit bank transfer details right now." },
      { status: 500 }
    );
  }
}

