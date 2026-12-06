import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { buildPlatformNotificationEmail, sendTransactionalEmail } from "@/lib/email";
import {
  checkAndRecordPublicRateLimit,
  extractClientIp,
  verifyTurnstileToken,
} from "@/lib/public-abuse";

export const dynamic = "force-dynamic";

const ContactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  emailOrPhone: z.string().trim().min(5, "Please enter your email or phone number.").max(120),
  collegeName: z.string().trim().max(120).optional().default(""),
  subject: z.string().trim().min(2, "Please enter a subject.").max(140),
  message: z.string().trim().min(5, "Please enter your message.").max(1500),
  website: z.string().optional().default(""), // Honeypot
  turnstileToken: z.string().optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = ContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your details." },
        { status: 400 }
      );
    }

    if (parsed.data.website.trim().length > 0) {
      return NextResponse.json({
        success: true,
        message: "Thank you! Your message has been received.",
      });
    }

    const clientIp = extractClientIp(request);
    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: turnstile.status });
    }

    const admin = createAdminSupabaseClient();
    const rate = await checkAndRecordPublicRateLimit(admin, {
      routeKey: "contact",
      ip: clientIp,
      identity: parsed.data.emailOrPhone,
    });
    if (!rate.allowed) {
      return NextResponse.json({ error: rate.error }, { status: rate.status });
    }

    const { error } = await admin.from("audit_log").insert({
      college_id: null,
      who: parsed.data.emailOrPhone,
      action: "platform_contact_message",
      after: {
        name: parsed.data.name,
        contact: parsed.data.emailOrPhone,
        college_name: parsed.data.collegeName,
        subject: parsed.data.subject,
        message: parsed.data.message,
      },
    });

    if (error) {
      console.error("[contact] audit_log insert failed:", error.message);
      return NextResponse.json(
        { error: "Unable to send your message right now." },
        { status: 500 }
      );
    }

    const { data: platformRow } = await admin
      .from("platform_settings")
      .select("email")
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

    if (adminEmails.length > 0) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
      const emailContent = buildPlatformNotificationEmail({
        heading: `Contact Message: ${parsed.data.subject}`,
        subtitle: parsed.data.collegeName || "Public Contact Form",
        bodyLines: [
          `<strong>From:</strong> ${parsed.data.name} (${parsed.data.emailOrPhone})`,
          ...(parsed.data.collegeName ? [`<strong>College:</strong> ${parsed.data.collegeName}`] : []),
          `<strong>Message:</strong> ${parsed.data.message}`,
        ],
        ctaLabel: "View in Platform Messages",
        ctaUrl: `${siteUrl.replace(/\/$/, "")}/platform/messages`,
      });
      await sendTransactionalEmail({
        to: adminEmails,
        subject: `[Contact] ${parsed.data.subject}`,
        html: emailContent.html,
        text: emailContent.text,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you! Your message has been sent to our team.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[contact] unexpected error:", err);
    return NextResponse.json(
      { error: "Unable to send your message right now." },
      { status: 500 }
    );
  }
}
