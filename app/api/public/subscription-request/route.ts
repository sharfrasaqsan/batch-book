import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { MARKETING_PLANS, getPlanPriceForCycle } from "@/content/pricing";
import { buildPlatformNotificationEmail, sendTransactionalEmail } from "@/lib/email";
import {
  buildServerProofObjectPath,
  checkAndRecordPublicRateLimit,
  countPendingSubscriptionRequestsForEmail,
  detectMagicProofType,
  extractClientIp,
  MAX_PENDING_SUBSCRIPTION_REQUESTS_PER_EMAIL,
  MAX_PROOF_BYTES,
  verifyTurnstileToken,
} from "@/lib/public-abuse";

export const dynamic = "force-dynamic";

const SubscriptionRequestSchema = z.object({
  planId: z.string().trim().min(1, "Please select a plan.").max(60),
  billingCycle: z.enum(["monthly", "yearly", "one_time"]),
  collegeName: z.string().trim().min(2, "Please enter your college name.").max(120),
  ownerName: z.string().trim().min(2, "Please enter your full name.").max(100),
  ownerEmail: z.string().trim().email("Please enter a valid email address.").max(120),
  phone: z.string().trim().min(5, "Please enter a phone or WhatsApp number.").max(40),
  reference: z.string().trim().max(120).optional().default(""),
  paidOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please enter a valid transfer date (YYYY-MM-DD)."),
  amount: z.coerce.number().finite().positive().optional(),
  note: z.string().trim().max(400).optional().default(""),
  website: z.string().optional().default(""), // Honeypot
  turnstileToken: z.string().optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let rawBody: Record<string, unknown> = {};
    let proofFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawBody = {
        planId: String(formData.get("planId") ?? ""),
        billingCycle: String(formData.get("billingCycle") ?? ""),
        collegeName: String(formData.get("collegeName") ?? ""),
        ownerName: String(formData.get("ownerName") ?? ""),
        ownerEmail: String(formData.get("ownerEmail") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        reference: String(formData.get("reference") ?? ""),
        paidOn: String(formData.get("paidOn") ?? ""),
        amount: formData.get("amount") ? Number(formData.get("amount")) : undefined,
        note: String(formData.get("note") ?? ""),
        website: String(formData.get("website") ?? ""),
        turnstileToken: String(formData.get("turnstileToken") ?? ""),
      };
      const maybeFile = formData.get("proof");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        proofFile = maybeFile;
      }
    } else {
      rawBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    }

    const parsed = SubscriptionRequestSchema.safeParse(rawBody);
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

    const clientIp = extractClientIp(request);
    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: turnstile.status });
    }

    if (!proofFile) {
      return NextResponse.json(
        { error: "Please attach your bank transfer proof (PDF or image)." },
        { status: 400 }
      );
    }
    if (proofFile.size > MAX_PROOF_BYTES) {
      return NextResponse.json(
        { error: "Proof file must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await proofFile.arrayBuffer());
    const detectedProof = detectMagicProofType(buffer);
    if (!detectedProof) {
      return NextResponse.json(
        { error: "Proof must be a valid PDF, JPG, PNG, or WEBP file." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();

    const rate = await checkAndRecordPublicRateLimit(admin, {
      routeKey: "subscription_request",
      ip: clientIp,
      identity: parsed.data.ownerEmail,
    });
    if (!rate.allowed) {
      return NextResponse.json({ error: rate.error }, { status: rate.status });
    }

    const pendingCount = await countPendingSubscriptionRequestsForEmail(
      admin,
      parsed.data.ownerEmail
    );
    if (pendingCount >= MAX_PENDING_SUBSCRIPTION_REQUESTS_PER_EMAIL) {
      return NextResponse.json(
        {
          error:
            "You already have 3 pending subscription requests under review. Please wait for verification.",
        },
        { status: 429 }
      );
    }

    // Always derive plan & authoritative price on the server (never trust client amount)
    const { data: dbPlans } = await admin
      .from("plans")
      .select("id, name, price_monthly, price_yearly, price_one_time, one_time_term_months, active")
      .eq("active", true);

    const dbMatch = (dbPlans || []).find(
      (p) =>
        p.id === parsed.data.planId ||
        p.name.toLowerCase() === parsed.data.planId.toLowerCase()
    );
    const staticMatch = MARKETING_PLANS.find(
      (p) =>
        p.id === parsed.data.planId ||
        p.name.toLowerCase() === parsed.data.planId.toLowerCase()
    );

    const resolvedPlan = dbMatch
      ? {
          id: dbMatch.id,
          name: dbMatch.name,
          monthlyPrice: Number(dbMatch.price_monthly),
          yearlyPrice: Number(dbMatch.price_yearly),
          oneTimePrice:
            dbMatch.price_one_time !== null && dbMatch.price_one_time !== undefined
              ? Number(dbMatch.price_one_time)
              : null,
        }
      : staticMatch || null;

    if (!resolvedPlan) {
      return NextResponse.json(
        { error: "Selected plan was not found." },
        { status: 400 }
      );
    }

    const serverAmount = getPlanPriceForCycle(resolvedPlan, parsed.data.billingCycle);
    if (serverAmount === null) {
      return NextResponse.json(
        { error: `One-time payment is not offered for the ${resolvedPlan.name} plan.` },
        { status: 400 }
      );
    }

    if (parsed.data.amount !== undefined && Math.abs(parsed.data.amount - serverAmount) > 0.01) {
      return NextResponse.json(
        { error: "Submitted amount does not match the selected plan price." },
        { status: 400 }
      );
    }

    const planName = resolvedPlan.name;
    const finalAmount = serverAmount;
    const finalReference =
      parsed.data.reference ||
      `TMS-${parsed.data.collegeName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "COLLEGE"}`;

    const objectPath = buildServerProofObjectPath(detectedProof.ext);

    const { error: uploadErr } = await admin.storage
      .from("platform-assets")
      .upload(objectPath, buffer, {
        contentType: detectedProof.mime,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: uploadErr.message || "Unable to upload bank transfer proof right now." },
        { status: 500 }
      );
    }

    const { error } = await admin.from("audit_log").insert({
      college_id: null,
      who: parsed.data.ownerEmail,
      action: "platform_subscription_request",
      after: {
        plan_id: parsed.data.planId,
        plan_name: planName,
        billing_cycle: parsed.data.billingCycle,
        payment_method: "bank",
        amount: finalAmount,
        paid_on: parsed.data.paidOn,
        reference: finalReference,
        college_name: parsed.data.collegeName,
        owner_name: parsed.data.ownerName,
        owner_email: parsed.data.ownerEmail,
        phone: parsed.data.phone,
        note: parsed.data.note,
        proof_path: objectPath,
        proof_type: detectedProof.mime,
      },
    });

    if (error) {
      await admin.storage.from("platform-assets").remove([objectPath]).catch(() => {});
      return NextResponse.json(
        { error: "Unable to submit bank transfer details right now." },
        { status: 500 }
      );
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
    const { data: platformRow } = await admin
      .from("platform_settings")
      .select("email, business_name")
      .eq("id", 1)
      .maybeSingle();

    const adminEmails = Array.from(
      new Set(
        [
          process.env.SUPER_ADMIN_EMAIL,
          platformRow?.email,
          process.env.NEXT_PUBLIC_CONTACT_EMAIL,
        ]
          .map((e) => (e || "").trim())
          .filter(Boolean)
      )
    );

    const adminEmailContent = buildPlatformNotificationEmail({
      heading: `New Bank Transfer Subscription: ${parsed.data.collegeName}`,
      subtitle: `${planName} (${parsed.data.billingCycle}) — LKR ${finalAmount.toLocaleString("en-LK")}`,
      bodyLines: [
        `<strong>College:</strong> ${parsed.data.collegeName}`,
        `<strong>Owner:</strong> ${parsed.data.ownerName} (${parsed.data.ownerEmail})`,
        `<strong>Phone / WhatsApp:</strong> ${parsed.data.phone}`,
        `<strong>Reference:</strong> ${finalReference} (Paid on ${parsed.data.paidOn})`,
        `<strong>Proof:</strong> ${proofFile.name} uploaded`,
        ...(parsed.data.note ? [`<strong>Note:</strong> ${parsed.data.note}`] : []),
      ],
      ctaLabel: "Review & Approve in Platform Console",
      ctaUrl: `${siteUrl.replace(/\/$/, "")}/platform/subscriptions`,
    });

    const ownerEmailContent = buildPlatformNotificationEmail({
      heading: `Bank Transfer Received — ${parsed.data.collegeName}`,
      subtitle: platformRow?.business_name || "Tutorial College Manager",
      bodyLines: [
        `Hi ${parsed.data.ownerName},`,
        `We received your bank transfer details (Ref: <strong>${finalReference}</strong>) and proof (<strong>${proofFile.name}</strong>) for the <strong>${planName} (${parsed.data.billingCycle})</strong> plan.`,
        `Our team is verifying the transfer in our People's Bank account. As soon as it is approved, your college will be activated and we will email your login instructions to ${parsed.data.ownerEmail}.`,
      ],
    });

    await Promise.allSettled([
      adminEmails.length > 0
        ? sendTransactionalEmail({
            to: adminEmails,
            subject: `[New Subscription] ${parsed.data.collegeName} — ${planName} (Ref: ${finalReference})`,
            html: adminEmailContent.html,
            text: adminEmailContent.text,
          })
        : Promise.resolve(),
      sendTransactionalEmail({
        to: parsed.data.ownerEmail,
        subject: `We received your bank transfer — ${parsed.data.collegeName}`,
        html: ownerEmailContent.html,
        text: ownerEmailContent.text,
        fromName: platformRow?.business_name || "Tutorial College Manager",
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        reference: finalReference,
        message: `Bank transfer reference ${finalReference} and proof (${proofFile.name}) received for ${planName} (${parsed.data.billingCycle}). We will verify the payment and email your login details to ${parsed.data.ownerEmail}.`,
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
