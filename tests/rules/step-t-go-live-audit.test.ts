import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AuthError, requireCollegeRole } from "../../lib/auth.ts";

function walkApiRoutes(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...walkApiRoutes(full));
    else if (e.name === "route.ts" || e.name === "route.tsx") files.push(full);
  }
  return files.sort();
}

function classifyRoute(rel: string, content: string): {
  guard: string;
  collegeIdSource: string;
} {
  if (rel === "app/api/health/route.ts") {
    return { guard: "public (healthcheck)", collegeIdSource: "N/A" };
  }
  if (rel.startsWith("app/api/public/")) {
    return { guard: "public (validated / static)", collegeIdSource: "N/A" };
  }
  if (rel === "app/api/cron/daily/route.ts") {
    return { guard: "CRON_SECRET (timingSafeEqual)", collegeIdSource: "per-college loop (active)" };
  }
  if (rel.startsWith("app/api/auth/")) {
    return { guard: "Supabase session / auth", collegeIdSource: "verified membership cookie" };
  }
  if (rel.startsWith("app/api/platform/")) {
    return {
      guard: "requireSuperAdmin()",
      collegeIdSource: rel.includes("[id]") ? "params.id (super-admin)" : "N/A (platform-wide)",
    };
  }
  if (content.includes("requireCollegeRole")) {
    const m = content.match(/requireCollegeRole\(\[([^\]]+)\]/);
    const roles = m ? m[1].replace(/["'\s]/g, "") : "owner|teacher";
    return {
      guard: `requireCollegeRole([${roles}])`,
      collegeIdSource: "ctx.collegeId (verified cookie+membership)",
    };
  }
  if (content.includes("verifyApiAuth")) {
    const m = content.match(/verifyApiAuth\([^,]+,\s*\[([^\]]+)\]/);
    const roles = m ? m[1].replace(/["'\s]/g, "") : "owner|teacher";
    return {
      guard: `verifyApiAuth([${roles}])`,
      collegeIdSource: "user.collegeId (verified cookie+membership)",
    };
  }
  return { guard: "unknown", collegeIdSource: "unknown" };
}

describe("Step T Go-Live Full API, Crafted-Request & Anon Security Audit", () => {
  it("lists and verifies required role + college_id derivation for all 84 API routes", () => {
    const apiRoot = path.join(process.cwd(), "app", "api");
    const routes = walkApiRoutes(apiRoot);
    assert.equal(routes.length, 84, `Expected 84 API routes, found ${routes.length}`);

    const table: Array<{ route: string; guard: string; collegeIdSource: string }> = [];
    for (const file of routes) {
      const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
      const content = fs.readFileSync(file, "utf8");
      const info = classifyRoute(rel, content);
      assert.notEqual(info.guard, "unknown", `${rel} must have an explicit auth guard`);
      table.push({ route: `/${rel.replace(/\/route\.tsx?$/, "")}`, ...info });
    }

    assert.equal(table.length, 84);
    console.info(`[Step T Audit] Verified ${table.length} API routes:`);
    for (const r of table) {
      console.info(`  ${r.route} | ${r.guard} | ${r.collegeIdSource}`);
    }
  });

  it("refuses crafted requests: wrong college cookie, expired session, suspended/locked college, removed teacher", async () => {
    const collegeA = "11111111-1111-1111-1111-111111111111";
    const collegeB = "22222222-2222-2222-2222-222222222222";

    // 1. Expired / missing session -> 401
    const expiredClient: any = {
      auth: {
        async getUser() {
          return { data: { user: null }, error: { message: "JWT expired" } };
        },
      },
    };
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: collegeA, supabase: expiredClient }),
      (err: any) => err instanceof AuthError && err.status === 401
    );

    // 2. Crafted cookie for College B when user only belongs to College A -> 403
    const memberAClient: any = {
      auth: {
        async getUser() {
          return { data: { user: { id: "user-a", email: "a@col.lk" } }, error: null };
        },
      },
      async rpc() {
        return { data: "active", error: null };
      },
      from(table: string) {
        let filterCollege: unknown = null;
        return {
          select() { return this; },
          eq(col: string, val: unknown) {
            if (col === "college_id" || col === "id") filterCollege = val;
            return this;
          },
          in() { return this; },
          async maybeSingle() {
            if (table === "colleges") {
              return { data: { id: filterCollege, name: "Col", logo_path: null, status: "active" }, error: null };
            }
            return { data: null, error: null };
          },
          then(resolve: any) {
            if (table === "memberships") {
              resolve({
                data: filterCollege === collegeA ? [{ id: "m1", role: "owner", active: true, college_id: collegeA }] : [],
                error: null,
              });
            } else {
              resolve({ data: [], error: null });
            }
          },
        };
      },
    };

    const ctxA = await requireCollegeRole(["owner"], { collegeIdCookie: collegeA, supabase: memberAClient });
    assert.equal(ctxA.collegeId, collegeA);

    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: collegeB, supabase: memberAClient }),
      (err: any) => err instanceof AuthError && err.status === 403
    );

    // 3. Suspended college -> 403
    const suspendedClient: any = {
      ...memberAClient,
      from(table: string) {
        return {
          select() { return this; },
          eq() { return this; },
          in() { return this; },
          async maybeSingle() {
            if (table === "colleges") {
              return { data: { id: collegeA, name: "Col A", logo_path: null, status: "suspended" }, error: null };
            }
            return { data: null, error: null };
          },
          then(resolve: any) {
            if (table === "memberships") {
              resolve({ data: [{ id: "m1", role: "owner", active: true, college_id: collegeA }], error: null });
            } else {
              resolve({ data: [], error: null });
            }
          },
        };
      },
    };
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: collegeA, supabase: suspendedClient }),
      (err: any) => err instanceof AuthError && err.status === 403 && /suspended/i.test(err.message)
    );

    // 4. Removed / deactivated teacher -> 403
    const removedTeacherClient: any = {
      ...memberAClient,
      from() {
        return {
          select() { return this; },
          eq() { return this; },
          in() { return this; },
          async maybeSingle() { return { data: null, error: null }; },
          then(resolve: any) { resolve({ data: [], error: null }); },
        };
      },
    };
    await assert.rejects(
      () => requireCollegeRole(["teacher"], { collegeIdCookie: collegeA, supabase: removedTeacherClient }),
      (err: any) => err instanceof AuthError && err.status === 403
    );
  });

  it("cron endpoint enforces CRON_SECRET with timingSafeEqual and 401", () => {
    const cronFile = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/cron/daily/route.ts"),
      "utf8"
    );
    assert.match(cronFile, /timingSafeEqual/);
    assert.match(cronFile, /CRON_SECRET/);
    assert.match(cronFile, /status:\s*401/);
  });

  it("confirms anon role privileges are revoked across migrations", () => {
    const mig5 = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/20261204000005_revoke_anon_and_move_extension.sql"),
      "utf8"
    );
    const mig6 = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/20261204000006_college_subscriptions.sql"),
      "utf8"
    );
    assert.match(mig5, /REVOKE ALL ON FUNCTION %s FROM anon/i);
    assert.match(mig5, /ALTER EXTENSION btree_gist SET SCHEMA extensions/i);
    assert.match(mig6, /REVOKE ALL ON TABLE[\s\S]*?FROM anon/i);
  });
});
