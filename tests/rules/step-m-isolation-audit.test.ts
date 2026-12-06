import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AuthError, requireCollegeRole } from "../../lib/auth.ts";

function walkApiRoutes(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walkApiRoutes(full);
    if (e.name === "route.ts" || e.name === "route.tsx") return [full];
    return [];
  });
}

function createMockSupabase(opts: {
  user: { id: string; email: string } | null;
  collegeStatus?: "active" | "suspended";
  membershipActive?: boolean;
  membershipCollege?: string;
  role?: "owner" | "teacher";
}) {
  const colleges = opts.collegeStatus
    ? [{ id: opts.membershipCollege || "col-a", name: "College A", logo_path: null, status: opts.collegeStatus }]
    : [];
  const memberships =
    opts.user && opts.membershipCollege
      ? [
          {
            id: "mem-1",
            user_id: opts.user.id,
            college_id: opts.membershipCollege,
            role: opts.role || "owner",
            active: opts.membershipActive ?? true,
          },
        ]
      : [];

  return {
    auth: {
      async getUser() {
        return { data: { user: opts.user }, error: null };
      },
    },
    from(table: string) {
      const filters: Array<(r: any) => boolean> = [];
      const api: any = {
        select() { return api; },
        eq(c: string, v: unknown) { filters.push((r) => r[c] === v); return api; },
        in(c: string, vals: unknown[]) { filters.push((r) => vals.includes(r[c])); return api; },
        async maybeSingle() {
          const src = table === "colleges" ? colleges : table === "memberships" ? memberships : [];
          return { data: src.filter((r) => filters.every((f) => f(r)))[0] ?? null, error: null };
        },
        then(resolve: any) {
          const src = table === "colleges" ? colleges : table === "memberships" ? memberships : [];
          resolve({ data: src.filter((r) => filters.every((f) => f(r))), error: null });
        },
      };
      return api;
    },
  } as any;
}

describe("Step M Complete API Isolation & Security Advisor Audit", () => {
  it("audits all 89 API routes for auth guard and non-trusting college_id derivation", () => {
    const apiRoot = path.join(process.cwd(), "app", "api");
    const routes = walkApiRoutes(apiRoot);
    assert.equal(routes.length, 89, `Expected 89 API routes, found ${routes.length}`);

    for (const file of routes) {
      const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
      const content = fs.readFileSync(file, "utf8");

      if (rel === "app/api/health/route.ts") continue;
      if (rel.startsWith("app/api/public/")) {
        assert.doesNotMatch(
          content,
          /from\(["'](students|fee_records|salary_records|teachers|classes|sessions)["']\)/,
          `${rel} must never query tenant tables`
        );
        continue;
      }
      if (rel === "app/api/cron/daily/route.ts") {
        assert.match(content, /timingSafeEqual/);
        assert.match(content, /CRON_SECRET/);
        continue;
      }
      if (rel.startsWith("app/api/auth/")) {
        assert.match(content, /getSessionUser|createServerSupabaseClient/);
        continue;
      }
      if (rel.startsWith("app/api/platform/")) {
        assert.match(content, /requireSuperAdmin\(/, `${rel} must requireSuperAdmin`);
        continue;
      }

      // All tenant routes (/api/owner, /api/teacher, /api/notifications, /api/salaries)
      assert.match(content, /requireCollegeRole\(/, `${rel} must call requireCollegeRole`);
      assert.doesNotMatch(
        content,
        /(body|searchParams\.get)\(["']collegeId["']\)/,
        `${rel} must never derive college_id from request body or query`
      );
    }
  });

  it("refuses crafted requests: wrong college cookie, expired session, suspended college, and removed teacher", async () => {
    // 1. Wrong college_id in cookie
    await assert.rejects(
      () =>
        requireCollegeRole(["owner"], {
          collegeIdCookie: "col-b",
          supabase: createMockSupabase({
            user: { id: "u-a", email: "a@col.test" },
            collegeStatus: "active",
            membershipCollege: "col-a",
            membershipActive: true,
            role: "owner",
          }),
        }),
      (e: any) => e instanceof AuthError && e.status === 403
    );

    // 2. Expired / missing session
    await assert.rejects(
      () =>
        requireCollegeRole(["owner"], {
          collegeIdCookie: "col-a",
          supabase: createMockSupabase({ user: null }),
        }),
      (e: any) => e instanceof AuthError && e.status === 401
    );

    // 3. Suspended college
    await assert.rejects(
      () =>
        requireCollegeRole(["owner"], {
          collegeIdCookie: "col-a",
          supabase: createMockSupabase({
            user: { id: "u-a", email: "a@col.test" },
            collegeStatus: "suspended",
            membershipCollege: "col-a",
            membershipActive: true,
            role: "owner",
          }),
        }),
      (e: any) => e instanceof AuthError && e.status === 403
    );

    // 4. Removed / deactivated teacher
    await assert.rejects(
      () =>
        requireCollegeRole(["teacher"], {
          collegeIdCookie: "col-a",
          supabase: createMockSupabase({
            user: { id: "t-removed", email: "t@col.test" },
            collegeStatus: "active",
            membershipCollege: "col-a",
            membershipActive: false,
            role: "teacher",
          }),
        }),
      (e: any) => e instanceof AuthError && e.status === 403
    );
  });

  it("all SQL migrations resolve Supabase Security Advisor checks (fixed search_path, security_invoker views, anon revoked)", () => {
    const migDir = path.join(process.cwd(), "supabase", "migrations");
    const allSql = fs
      .readdirSync(migDir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => fs.readFileSync(path.join(migDir, f), "utf8"))
      .join("\n");

    const fnMatches = [...allSql.matchAll(/CREATE OR REPLACE FUNCTION\s+public\.([a-zA-Z0-9_]+)\s*\(/g)];
    for (const m of fnMatches) {
      const fnName = m[1];
      const hasInlineSearchPath = new RegExp(
        `CREATE OR REPLACE FUNCTION\\s+public\\.${fnName}\\b[\\s\\S]*?SET search_path`,
        "m"
      ).test(allSql);
      const hasAlterSearchPath = new RegExp(
        `ALTER FUNCTION\\s+public\\.${fnName}\\b[\\s\\S]*?SET search_path`,
        "m"
      ).test(allSql);
      assert.ok(
        hasInlineSearchPath || hasAlterSearchPath,
        `Function public.${fnName} must have a fixed search_path`
      );
    }

    assert.match(allSql, /ALTER VIEW public\.teacher_class_students\s+SET\s*\(security_invoker\s*=\s*true\)/);
    assert.match(allSql, /ALTER VIEW public\.platform_college_counts\s+SET\s*\(security_invoker\s*=\s*true\)/);
    assert.match(allSql, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon/);
  });
});
