import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { notify } from "@/lib/db/notifications";
import { buildPlatformNotificationEmail, sendTransactionalEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const IHavePaidSchema = z.object({
  planId: z.string().trim().max(80).optional().default(""),
  planName: z.string().trim().max(80).optional().default(""),
  billingCycle: z.enum(["monthly", "yearly", "one_time"]).optional(),
  amount: z.coerce.number().finite().positive().optional(),
  paidOn: z.string().trim().max(20).optional().default(""),
  reference: z.string().trim().max(120).optional().default(""),
  note: z.string().trim().max(300).optional().default(""),
});

function resolveProofMime(file: File): string | null {
  const t = (file.type || "").toLowerCase();
  if (ALLOWED_PROOF_TYPES.has(t)) return t;
  if (t === "image/jpg") return "image/jpeg";
  if (t === "application/x-pdf") return "application/pdf";
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf") return "application/pdf";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

function extFromFile(file: File, mime: string): string {
  const fromName = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName) return fromName;
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"], { allowLockedOrSuspended: true });
    const contentType = request.headers.get("content-type") || "";
    let rawBody: Record<string, unknown> = {};
    let proofFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const amountVal = formData.get("amount");
      const cycleVal = formData.get("billingCycle");
      rawBody = {
        planId: String(formData.get("planId") ?? ""),
        planName: String(formData.get("planName") ?? ""),
        billingCycle:
          cycleVal === "monthly" || cycleVal === "yearly" || cycleVal === "one_time"
            ? cycleVal
            : undefined,
        amount: amountVal ? Number(amountVal) : undefined,
        paidOn: String(formData.get("paidOn") ?? ""),
        reference: String(formData.get("reference") ?? ""),
        note: String(formData.get("note") ?? ""),
      };
      const maybeFile = formData.get("proof");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        proofFile = maybeFile;
      }
    } else {
      rawBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    }

    const parsed = IHavePaidSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    let resolvedProofMime: string | null = null;
    if (proofFile) {
      resolvedProofMime = resolveProofMime(proofFile);
      if (!resolvedProofMime) {
        return NextResponse.json(
          { error: "Proof must be a PDF, JPG, PNG, or WEBP file." },
          { status: 400 }
        );
      }
      if (proofFile.size > MAX_PROOF_BYTES) {
        return NextResponse.json(
          { error: "Proof file must be 5 MB or smaller." },
          { status: 400 }
        );
      }
    }

    const admin = createAdminSupabaseClient();

    let proofPath: string | null = null;
    if (proofFile && resolvedProofMime) {
      const safeSlug =
        (parsed.data.reference || ctx.collegeId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) ||
        "owner-proof";
      const ext = extFromFile(proofFile, resolvedProofMime);
      const objectPath = `subscription-proofs/${ctx.collegeId}/${Date.now()}-${safeSlug}.${ext}`;
      const buffer = Buffer.from(await proofFile.arrayBuffer());
      const { error: uploadErr } = await admin.storage
        .from("platform-assets")
        .upload(objectPath, buffer, {
          contentType: resolvedProofMime,
          upsert: false,
        });
      if (uploadErr) {
        return NextResponse.json(
          { error: uploadErr.message || "Unable to upload bank transfer proof." },
          { status: 500 }
        );
      }
      proofPath = objectPath;
    }

    const { data: superAdmins } = await admin.from("platform_admins").select("user_id");

    const refText = parsed.data.reference ? ` (Ref: ${parsed.data.reference})` : "";
    const planText = parsed.data.planName
      ? ` for ${parsed.data.planName}${parsed.data.billingCycle ? ` (${parsed.data.billingCycle})` : ""}`
      : "";
    const amountText = parsed.data.amount
      ? ` of LKR ${parsed.data.amount.toLocaleString("en-LK")}`
      : "";
    const proofText = proofPath ? " [Proof attached]" : "";
    const msg = `${ctx.collegeName} owner (${ctx.email}) reported a bank transfer${amountText}${planText}${refText}.${proofText} Please verify and record it.`;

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
        proof_path: proofPath,
        proof_name: proofFile?.name || null,
      },
    });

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
        heading: `Owner Payment Notice: ${ctx.collegeName}`,
        subtitle: parsed.data.planName
          ? `${parsed.data.planName}${parsed.data.billingCycle ? ` (${parsed.data.billingCycle})` : ""}`
          : "Subscription Renewal",
        bodyLines: [
          msg,
          ...(parsed.data.note ? [`<strong>Note:</strong> ${parsed.data.note}`] : []),
        ],
        ctaLabel: "Review & Approve in Platform Console",
        ctaUrl: `${siteUrl.replace(/\/$/, "")}/platform/subscriptions`,
      });
      await sendTransactionalEmail({
        to: adminEmails,
        subject: `[Payment Notice] ${ctx.collegeName}${refText}`,
        html: emailContent.html,
        text: emailContent.text,
      }).catch(() => {});
    }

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
