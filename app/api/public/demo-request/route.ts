import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const DemoRequestSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  collegeName: z.string().trim().min(2, "Please enter your college name.").max(120),
  contact: z.string().trim().min(5, "Please enter a phone number or email.").max(120),
  studentCount: z.string().trim().max(40).optional().default(""),
  note: z.string().trim().max(400).optional().default(""),
  website: z.string().optional().default(""), // Honeypot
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

    const admin = createAdminSupabaseClient();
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
      return NextResponse.json(
        { error: "Unable to submit demo request right now." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you! We received your request and will reach out shortly.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to submit demo request right now." },
      { status: 500 }
    );
  }
}

