import * as crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const PUBLIC_HOURLY_LIMIT = 5;
export const PUBLIC_DAILY_LIMIT = 20;
export const MAX_PENDING_SUBSCRIPTION_REQUESTS_PER_EMAIL = 3;

export interface TurnstileVerifyResult {
  ok: boolean;
  status: number;
  error?: string;
}

export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string,
  fetchImpl: typeof fetch = fetch
): Promise<TurnstileVerifyResult> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: "Human verification is not configured on this server.",
    };
  }

  const trimmedToken = (token || "").trim();
  if (!trimmedToken) {
    return {
      ok: false,
      status: 400,
      error: "Please complete the verification check.",
    };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: trimmedToken,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const res = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: "Unable to verify human check right now. Please try again.",
      };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data?.success) {
      return {
        ok: false,
        status: 400,
        error: "Verification check failed. Please try again.",
      };
    }

    return { ok: true, status: 200 };
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Unable to verify human check right now. Please try again.",
    };
  }
}

export function extractClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) return cfIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded.trim()) {
    return forwarded.split(",")[0].trim() || "unknown";
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();

  return "unknown";
}

export function hashAbuseKey(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return "";
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export interface RateLimitResult {
  allowed: boolean;
  status: number;
  error?: string;
}

export async function checkAndRecordPublicRateLimit(
  admin: SupabaseClient,
  opts: {
    routeKey: string;
    ip: string;
    identity?: string;
    now?: Date;
  }
): Promise<RateLimitResult> {
  const now = opts.now ?? new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  const ipHash = hashAbuseKey(opts.ip || "unknown");
  const identityHash = hashAbuseKey(opts.identity || "");

  const [ipHourly, ipDaily, idHourly, idDaily] = await Promise.all([
    admin
      .from("public_rate_limits")
      .select("id", { count: "exact", head: true })
      .eq("route_key", opts.routeKey)
      .eq("ip_hash", ipHash)
      .gte("created_at", oneHourAgo),
    admin
      .from("public_rate_limits")
      .select("id", { count: "exact", head: true })
      .eq("route_key", opts.routeKey)
      .eq("ip_hash", ipHash)
      .gte("created_at", oneDayAgo),
    identityHash
      ? admin
          .from("public_rate_limits")
          .select("id", { count: "exact", head: true })
          .eq("route_key", opts.routeKey)
          .eq("identity_hash", identityHash)
          .gte("created_at", oneHourAgo)
      : Promise.resolve({ count: 0 }),
    identityHash
      ? admin
          .from("public_rate_limits")
          .select("id", { count: "exact", head: true })
          .eq("route_key", opts.routeKey)
          .eq("identity_hash", identityHash)
          .gte("created_at", oneDayAgo)
      : Promise.resolve({ count: 0 }),
  ]);

  if ((ipHourly.count ?? 0) >= PUBLIC_HOURLY_LIMIT) {
    return {
      allowed: false,
      status: 429,
      error: "Too many requests from your network. Please wait an hour and try again.",
    };
  }
  if ((ipDaily.count ?? 0) >= PUBLIC_DAILY_LIMIT) {
    return {
      allowed: false,
      status: 429,
      error: "Daily submission limit reached for your network. Please try again tomorrow.",
    };
  }
  if (identityHash && (idHourly.count ?? 0) >= PUBLIC_HOURLY_LIMIT) {
    return {
      allowed: false,
      status: 429,
      error: "Too many requests for this email/contact. Please wait an hour and try again.",
    };
  }
  if (identityHash && (idDaily.count ?? 0) >= PUBLIC_DAILY_LIMIT) {
    return {
      allowed: false,
      status: 429,
      error: "Daily submission limit reached for this email/contact. Please try again tomorrow.",
    };
  }

  await admin.from("public_rate_limits").insert({
    route_key: opts.routeKey,
    ip_hash: ipHash,
    identity_hash: identityHash,
  });

  return { allowed: true, status: 200 };
}

export async function countPendingSubscriptionRequestsForEmail(
  admin: SupabaseClient,
  email: string
): Promise<number> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return 0;

  const { data: reqRows } = await admin
    .from("audit_log")
    .select("id, who")
    .eq("action", "platform_subscription_request")
    .ilike("who", normalized);

  const ids = (reqRows || []).map((r) => r.id);
  if (ids.length === 0) return 0;

  const { data: resolvedRows } = await admin
    .from("audit_log")
    .select("after")
    .in("action", ["platform_subscription_request_approved", "platform_subscription_request_dismissed"])
    .limit(500);

  const resolvedIds = new Set<string>();
  for (const row of resolvedRows || []) {
    const rid = (row.after as Record<string, unknown> | null)?.request_id;
    if (typeof rid === "string") resolvedIds.add(rid);
  }

  return ids.filter((id) => !resolvedIds.has(id)).length;
}

export interface DetectedProofType {
  mime: "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
  ext: "pdf" | "jpg" | "png" | "webp";
}

/**
 * Validates file type strictly from magic bytes (ignoring client MIME and filename).
 */
export function detectMagicProofType(buffer: Uint8Array): DetectedProofType | null {
  if (buffer.length < 12) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mime: "application/pdf", ext: "pdf" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

export function buildServerProofObjectPath(ext: DetectedProofType["ext"]): string {
  return `subscription-proofs/${Date.now()}-${crypto.randomUUID()}.${ext}`;
}
