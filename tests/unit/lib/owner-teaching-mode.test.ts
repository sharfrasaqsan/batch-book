import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

function makeJwt(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload))
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${encoded}.sig`;
}

describe("Middleware: Owner Teaching Mode & Role Isolation", () => {
  const futureExp = Math.floor(Date.now() / 1000) + 3600;

  it("redirects non-teaching owner away from /teacher to /owner", () => {
    const token = makeJwt({ sub: "own_1", role: "owner", exp: futureExp });
    const req = new NextRequest("http://localhost:3000/teacher", {
      headers: { cookie: `__session=${token}` },
    });
    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/owner");
  });

  it("allows owner with isTeacher=true to access /teacher", () => {
    const token = makeJwt({ sub: "own_1", role: "owner", isTeacher: true, exp: futureExp });
    const req = new NextRequest("http://localhost:3000/teacher/timetable", {
      headers: { cookie: `__session=${token}` },
    });
    const res = middleware(req);
    expect(res.status).toBe(200);
  });

  it("allows owner with isTeacher=true to still access /owner", () => {
    const token = makeJwt({ sub: "own_1", role: "owner", isTeacher: true, exp: futureExp });
    const req = new NextRequest("http://localhost:3000/owner/classes", {
      headers: { cookie: `__session=${token}` },
    });
    const res = middleware(req);
    expect(res.status).toBe(200);
  });

  it("blocks regular teacher from accessing /owner", () => {
    const token = makeJwt({ sub: "tch_1", role: "teacher", exp: futureExp });
    const req = new NextRequest("http://localhost:3000/owner", {
      headers: { cookie: `__session=${token}` },
    });
    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/teacher");
  });

  it("redirects unauthenticated user from /teacher to /login", () => {
    const req = new NextRequest("http://localhost:3000/teacher");
    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?from=%2Fteacher");
  });
});
