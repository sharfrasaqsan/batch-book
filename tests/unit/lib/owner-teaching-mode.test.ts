import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/server", () => ({
  createMiddlewareSupabaseClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
    },
  }),
}));

import { middleware } from "@/middleware";

describe("Middleware: Protected Routes", () => {
  it("redirects unauthenticated user from /teacher to /login", async () => {
    const req = new NextRequest("http://localhost:3000/teacher");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?from=%2Fteacher");
  });

  it("redirects unauthenticated user from /owner to /login", async () => {
    const req = new NextRequest("http://localhost:3000/owner");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?from=%2Fowner");
  });

  it("redirects unauthenticated user from /platform to /login", async () => {
    const req = new NextRequest("http://localhost:3000/platform");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?from=%2Fplatform");
  });
});
