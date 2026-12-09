import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRequireCollegeRole = vi.fn();
const mockCreateAdmin = vi.fn();
const mockCreateServer = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireCollegeRole: (...args: any[]) => mockRequireCollegeRole(...args),
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createAdminSupabaseClient: (...args: any[]) => mockCreateAdmin(...args),
  createServerSupabaseClient: (...args: any[]) => mockCreateServer(...args),
}));

describe("Owner Teaching Mode API persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireCollegeRole.mockResolvedValue({
      userId: "owner-1",
      email: "owner@college.lk",
      collegeId: "col-1",
      role: "owner",
    });
  });

  it("persists active=true when called with { isTeacher: true } or { enable: true } and GET returns true on refresh", async () => {
    let storedTeacher: { id: string; full_name: string; active: boolean } | null = null;

    mockCreateAdmin.mockReturnValue({
      from: (table: string) => {
        if (table === "memberships") {
          return {
            upsert: async () => ({ error: null }),
          };
        }
        return {
          upsert: (row: any) => {
            storedTeacher = {
              id: "t-owner-1",
              full_name: row.full_name,
              active: Boolean(row.active),
            };
            return {
              select: () => ({
                single: async () => ({ data: storedTeacher, error: null }),
              }),
            };
          },
          update: (patch: any) => ({
            eq: () => ({
              eq: async () => {
                if (storedTeacher) storedTeacher.active = Boolean(patch.active);
                return { error: null };
              },
            }),
          }),
        };
      },
    });

    mockCreateServer.mockImplementation(async () => ({
      from: () => ({
        select: () => {
          const chain: any = {
            eq: () => chain,
            maybeSingle: async () => ({ data: storedTeacher, error: null }),
          };
          return chain;
        },
      }),
    }));

    const { GET, POST } = await import("@/app/api/owner/teaching-mode/route");

    const postRes = await POST(
      new NextRequest("http://localhost/api/owner/teaching-mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTeacher: true, name: "Principal Silva" }),
      })
    );
    expect(postRes.status).toBe(200);
    expect((await postRes.json()).isTeacher).toBe(true);

    // Simulate page refresh calling GET
    const getRes = await GET();
    expect(getRes.status).toBe(200);
    const getBody = await getRes.json();
    expect(getBody.isTeacher).toBe(true);
    expect(getBody.teacherName).toBe("Principal Silva");

    // Disable again
    const offRes = await POST(
      new NextRequest("http://localhost/api/owner/teaching-mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTeacher: false }),
      })
    );
    expect(offRes.status).toBe(200);
    expect((await (await GET()).json()).isTeacher).toBe(false);
  });
});
