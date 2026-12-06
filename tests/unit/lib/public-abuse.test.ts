import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  buildServerProofObjectPath,
  checkAndRecordPublicRateLimit,
  detectMagicProofType,
  MAX_PROOF_BYTES,
  verifyTurnstileToken,
} from "@/lib/public-abuse";
import { cleanupExpiredPublicRequests } from "@/lib/cron-daily";

describe("Item 1: Public Form Abuse Protection", () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;

  beforeEach(() => {
    process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalSecret;
    }
  });

  it("fails closed when TURNSTILE_SECRET_KEY is missing", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const res = await verifyTurnstileToken("some-token", "1.2.3.4");
    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
  });

  it("rejects empty or invalid Turnstile tokens", async () => {
    const emptyRes = await verifyTurnstileToken("", "1.2.3.4");
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.status).toBe(400);

    const failFetch = vi.fn(async () => new Response(JSON.stringify({ success: false }), { status: 200 }));
    const invalidRes = await verifyTurnstileToken("bad-token", "1.2.3.4", failFetch as any);
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.status).toBe(400);

    const okFetch = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
    const validRes = await verifyTurnstileToken("good-token", "1.2.3.4", okFetch as any);
    expect(validRes.ok).toBe(true);
  });

  it("enforces durable 5/hr and 20/day rate limits with 429", async () => {
    const mockAdmin = (counts: number[]) => {
      let idx = 0;
      const inserted: any[] = [];
      return {
        inserted,
        from: () => ({
          select: () => {
            const chain: any = {
              eq: () => chain,
              gte: async () => ({ count: counts[idx++] ?? 0 }),
            };
            return chain;
          },
          insert: async (row: any) => {
            inserted.push(row);
            return { error: null };
          },
        }),
      } as any;
    };

    const allowedAdmin = mockAdmin([4, 10, 1, 2]);
    const ok = await checkAndRecordPublicRateLimit(allowedAdmin, {
      routeKey: "contact",
      ip: "203.0.113.1",
      identity: "owner@college.lk",
    });
    expect(ok.allowed).toBe(true);
    expect(allowedAdmin.inserted).toHaveLength(1);

    const hourlyBlockedAdmin = mockAdmin([5, 5, 0, 0]);
    const blockedHour = await checkAndRecordPublicRateLimit(hourlyBlockedAdmin, {
      routeKey: "contact",
      ip: "203.0.113.1",
      identity: "owner@college.lk",
    });
    expect(blockedHour.allowed).toBe(false);
    expect(blockedHour.status).toBe(429);

    const dailyBlockedAdmin = mockAdmin([1, 20, 0, 0]);
    const blockedDay = await checkAndRecordPublicRateLimit(dailyBlockedAdmin, {
      routeKey: "contact",
      ip: "203.0.113.1",
      identity: "owner@college.lk",
    });
    expect(blockedDay.allowed).toBe(false);
    expect(blockedDay.status).toBe(429);
  });

  it("rejects renamed .exe and spoofed MIME types by inspecting magic bytes", () => {
    // Windows PE executable (MZ...)
    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    expect(detectMagicProofType(exeBytes)).toBeNull();

    // Spoofed HTML disguised as PNG
    const htmlBytes = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    expect(detectMagicProofType(htmlBytes)).toBeNull();

    // Real PDF
    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
    expect(detectMagicProofType(pdfBytes)).toEqual({ mime: "application/pdf", ext: "pdf" });

    // Real JPEG
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    expect(detectMagicProofType(jpgBytes)).toEqual({ mime: "image/jpeg", ext: "jpg" });

    // Real PNG
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    expect(detectMagicProofType(pngBytes)).toEqual({ mime: "image/png", ext: "png" });

    // Real WebP
    const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    expect(detectMagicProofType(webpBytes)).toEqual({ mime: "image/webp", ext: "webp" });

    // Server-generated path never uses client filename
    const path = buildServerProofObjectPath("pdf");
    expect(path).toMatch(/^subscription-proofs\/\d+-[0-9a-f-]+\.pdf$/);
  });

  it("route handlers reject bot submissions (missing Turnstile), oversized proofs, and renamed executables", async () => {
    const { POST: contactPost } = await import("@/app/api/public/contact/route");
    const botReq = new NextRequest("http://localhost/api/public/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bot User",
        emailOrPhone: "bot@example.com",
        subject: "Spam",
        message: "Buy cheap things now please!",
      }),
    });
    const botRes = await contactPost(botReq);
    expect(botRes.status).toBe(400);

    // Oversized file (> 5 MB) rejected
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }))
    );
    const { POST: subPost } = await import("@/app/api/public/subscription-request/route");
    const bigForm = new FormData();
    bigForm.append("planId", "starter");
    bigForm.append("billingCycle", "monthly");
    bigForm.append("collegeName", "Test College");
    bigForm.append("ownerName", "Owner Name");
    bigForm.append("ownerEmail", "owner@test.lk");
    bigForm.append("phone", "0771234567");
    bigForm.append("paidOn", "2026-12-06");
    bigForm.append("turnstileToken", "valid-token");
    bigForm.append(
      "proof",
      new File([new Uint8Array(MAX_PROOF_BYTES + 1)], "huge.pdf", { type: "application/pdf" })
    );

    const bigReq = {
      headers: new Headers({ "content-type": "multipart/form-data; boundary=test" }),
      formData: async () => bigForm,
    } as unknown as NextRequest;
    const bigRes = await subPost(bigReq);
    expect(bigRes.status).toBe(400);
    expect((await bigRes.json()).error).toMatch(/5 MB/i);

    // Renamed .exe disguised as PDF rejected
    const exeForm = new FormData();
    exeForm.append("planId", "starter");
    exeForm.append("billingCycle", "monthly");
    exeForm.append("collegeName", "Test College");
    exeForm.append("ownerName", "Owner Name");
    exeForm.append("ownerEmail", "owner@test.lk");
    exeForm.append("phone", "0771234567");
    exeForm.append("paidOn", "2026-12-06");
    exeForm.append("turnstileToken", "valid-token");
    exeForm.append(
      "proof",
      new File(
        [new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00])],
        "malware.pdf",
        { type: "application/pdf" }
      )
    );
    const exeReq = {
      headers: new Headers({ "content-type": "multipart/form-data; boundary=test" }),
      formData: async () => exeForm,
    } as unknown as NextRequest;
    const exeRes = await subPost(exeReq);
    expect(exeRes.status).toBe(400);
    expect((await exeRes.json()).error).toMatch(/valid PDF, JPG, PNG, or WEBP/i);

    vi.unstubAllGlobals();
  });

  it("cleanupExpiredPublicRequests removes >30d rejected/abandoned requests and their proof files", async () => {
    const removedStorage: string[] = [];
    const deletedIds: string[] = [];

    const mockAdmin = {
      storage: {
        from: () => ({
          remove: async (paths: string[]) => {
            removedStorage.push(...paths);
            return { error: null };
          },
        }),
      },
      from: (table: string) => {
        if (table === "public_rate_limits") {
          return { delete: () => ({ lt: async () => ({ error: null }) }) };
        }
        return {
          select: () => ({
            in: () => ({
              lt: async () => ({
                data: [
                  { id: "req-approved", after: { proof_path: "subscription-proofs/keep.pdf" } },
                  { id: "req-abandoned", after: { proof_path: "subscription-proofs/drop.pdf" } },
                ],
              }),
            }),
            eq: async () => ({
              data: [{ after: { request_id: "req-approved" } }],
            }),
          }),
          delete: () => ({
            in: async (_col: string, ids: string[]) => {
              deletedIds.push(...ids);
              return { error: null };
            },
          }),
        };
      },
    };

    const result = await cleanupExpiredPublicRequests(mockAdmin, new Date("2026-12-06T00:00:00Z"));
    expect(result).toEqual({ removedRequests: 1, removedFiles: 1 });
    expect(removedStorage).toEqual(["subscription-proofs/drop.pdf"]);
    expect(deletedIds).toEqual(["req-abandoned"]);
  });
});
