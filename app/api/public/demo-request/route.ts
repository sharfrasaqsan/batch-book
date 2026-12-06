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

const DemoRequestSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  collegeName: z.string().trim().min(2, "Please enter your college name.").max(120),
  contact: z.string().trim().min(5, "Please enter a phone number or email.").max(120),
  studentCount: z.string().trim().max(40).optional().default(""),
  note: z.string().trim().max(400).optional().default(""),
  website: z.string().optional().default(""), // Honeypot
  turnstileToken: z.string().optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = DemoRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your details." },
        { status: 400 }
      );
    }

    // Silently accept bot honeypot submissions without writing
    if (parsed.data.website.trim().length > 0) {
      return NextResponse.json({
        success: true,
        message: "Thank you! We will contact you shortly.",
      });
    }

    const clientIp = extractClientIp(request);
    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: turnstile.status });
    }

    const admin = createAdminSupabaseClient();
    const rate = await checkAndRecordPublicRateLimit(admin, {
      routeKey: "demo_request",
      ip: clientIp,
      identity: parsed.data.contact,
    });
    if (!rate.allowed) {
      return NextResponse.json({ error: rate.error }, { status: rate.status });
    }

    const { error } = await admin.from("audit_log").insert({
      college_id: null,
      who: parsed.data.contact,
      action: "platform_demo_request",
      after: {
        name: parsed.data.name,
        college_name: parsed.data.collegeName,
        contact: parsed.data.contact,
        student_count: parsed.data.studentCount,
        note: parsed.data.note,
      },
    });

    if (error) {
      console.error("[demo-request] audit_log insert failed:", error.message);
      return NextResponse.json(
        { error: "Unable to submit demo request right now." },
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
      const emailContent = buildPlatformNotificationEmail({
        heading: `New Demo Request: ${parsed.data.collegeName}`,
        subtitle: parsed.data.studentCount ? `Students: ${parsed.data.studentCount}` : undefined,
        bodyLines: [
          `<strong>Name:</strong> ${parsed.data.name}`,
          `<strong>College:</strong> ${parsed.data.collegeName}`,
          `<strong>Contact:</strong> ${parsed.data.contact}`,
          ...(parsed.data.note ? [`<strong>Note:</strong> ${parsed.data.note}`] : []),
        ],
      });
      await sendTransactionalEmail({
        to: adminEmails,
        subject: `[Demo Request] ${parsed.data.collegeName}`,
        html: emailContent.html,
        text: emailContent.text,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you! We received your request and will reach out shortly.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[demo-request] unexpected error:", err);
    return NextResponse.json(
      { error: "Unable to submit demo request right now." },
      { status: 500 }
    );
  }
}

