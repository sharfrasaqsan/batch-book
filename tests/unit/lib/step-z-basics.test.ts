import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const mockCreateAdmin = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createAdminSupabaseClient: (...args: any[]) => mockCreateAdmin(...args),
}));

describe("Item 5: Basics (Health DB Check, Error Monitor, No console.log)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("/api/health returns 200 when DB responds and 503 when DB errors", async () => {
    mockCreateAdmin.mockReturnValue({
      from: () => ({
        select: () => ({
          limit: async () => ({ data: [{ id: "p1" }], error: null }),
        }),
      }),
    });

    const { GET } = await import("@/app/api/health/route");
    const okRes = await GET();
    expect(okRes.status).toBe(200);
    expect((await okRes.json()).db).toBe("ok");

    mockCreateAdmin.mockReturnValue({
      from: () => ({
        select: () => ({
          limit: async () => ({ data: null, error: { message: "connection refused" } }),
        }),
        insert: async () => ({ error: null }),
      }),
    });

    const errRes = await GET();
    expect(errRes.status).toBe(503);
    expect((await errRes.json()).db).toBe("error");
  });

  it("removes console.log calls from lib/cron-daily.ts and lib/email.ts", () => {
    const root = process.cwd();
    const cron = fs.readFileSync(path.join(root, "lib/cron-daily.ts"), "utf8");
    const email = fs.readFileSync(path.join(root, "lib/email.ts"), "utf8");
    expect(cron).not.toMatch(/console\.log\(/);
    expect(email).not.toMatch(/console\.log\(/);
  });
});
