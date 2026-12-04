import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AuthError,
  getSessionUser,
  requireCollegeRole,
  requireSuperAdmin,
} from "../../lib/auth.ts";

interface MockDbState {
  user: { id: string; email: string; user_metadata?: { full_name?: string } } | null;
  platformAdmins: string[];
  colleges: Array<{ id: string; name: string; logo_path: string | null; status: "active" | "suspended" }>;
  memberships: Array<{ id: string; user_id: string; college_id: string; role: "owner" | "teacher"; active: boolean }>;
  teachers: Array<{ id: string; college_id: string; user_id: string; active: boolean }>;
}

function createMockSupabase(state: MockDbState): any {
  function buildQuery(table: string) {
    const filters: Array<(row: any) => boolean> = [];
    const api: any = {
      select() {
        return api;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return api;
      },
      in(col: string, vals: unknown[]) {
        filters.push((row) => vals.includes(row[col]));
        return api;
      },
      async maybeSingle() {
        const rows = getRows(table).filter((r) => filters.every((f) => f(r)));
        return { data: rows[0] ?? null, error: null };
      },
      then(resolve: any) {
        const rows = getRows(table).filter((r) => filters.every((f) => f(r)));
        resolve({ data: rows, error: null });
      },
    };
    return api;
  }

  function getRows(table: string): any[] {
    if (table === "platform_admins") {
      return state.platformAdmins.map((user_id) => ({ user_id }));
    }
    if (table === "colleges") return state.colleges;
    if (table === "memberships") return state.memberships;
    if (table === "teachers") return state.teachers;
    return [];
  }

  return {
    auth: {
      async getUser() {
        return { data: { user: state.user }, error: null };
      },
    },
    from(table: string) {
      return buildQuery(table);
    },
  };
}

describe("Step F Supabase Auth & Multi-College Isolation", () => {
  const collegeA = "11111111-1111-1111-1111-111111111111";
  const collegeB = "22222222-2222-2222-2222-222222222222";
  const suspendedCollege = "33333333-3333-3333-3333-333333333333";

  it("refuses owner of college A when tcm_college cookie is changed to college B", async () => {
    const mock = createMockSupabase({
      user: { id: "owner-a", email: "ownera@test.com" },
      platformAdmins: [],
      colleges: [
        { id: collegeA, name: "College A", logo_path: null, status: "active" },
        { id: collegeB, name: "College B", logo_path: null, status: "active" },
      ],
      memberships: [
        { id: "m1", user_id: "owner-a", college_id: collegeA, role: "owner", active: true },
      ],
      teachers: [],
    });

    // Allowed on College A
    const ctxA = await requireCollegeRole(["owner"], { collegeIdCookie: collegeA, supabase: mock });
    assert.equal(ctxA.collegeId, collegeA);
    assert.equal(ctxA.role, "owner");

    // Refused on College B
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: collegeB, supabase: mock }),
      (err: any) => err instanceof AuthError && err.status === 403
    );
  });

  it("refuses access when the active college is suspended", async () => {
    const mock = createMockSupabase({
      user: { id: "owner-s", email: "owners@test.com" },
      platformAdmins: [],
      colleges: [
        { id: suspendedCollege, name: "Suspended College", logo_path: null, status: "suspended" },
      ],
      memberships: [
        { id: "m2", user_id: "owner-s", college_id: suspendedCollege, role: "owner", active: true },
      ],
      teachers: [],
    });

    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: suspendedCollege, supabase: mock }),
      (err: any) => err instanceof AuthError && err.status === 403 && err.message.includes("suspended")
    );
  });

  it("teacher at two colleges switches college cookie and receives only the chosen collegeId and teacherId", async () => {
    const mock = createMockSupabase({
      user: { id: "dual-teacher", email: "teacher@test.com" },
      platformAdmins: [],
      colleges: [
        { id: collegeA, name: "College A", logo_path: null, status: "active" },
        { id: collegeB, name: "College B", logo_path: "2222/logo.png", status: "active" },
      ],
      memberships: [
        { id: "ma", user_id: "dual-teacher", college_id: collegeA, role: "teacher", active: true },
        { id: "mb", user_id: "dual-teacher", college_id: collegeB, role: "teacher", active: true },
      ],
      teachers: [
        { id: "teacher-rec-a", college_id: collegeA, user_id: "dual-teacher", active: true },
        { id: "teacher-rec-b", college_id: collegeB, user_id: "dual-teacher", active: true },
      ],
    });

    const ctxA = await requireCollegeRole(["teacher"], { collegeIdCookie: collegeA, supabase: mock });
    assert.equal(ctxA.collegeId, collegeA);
    assert.equal(ctxA.teacherId, "teacher-rec-a");

    const ctxB = await requireCollegeRole(["teacher"], { collegeIdCookie: collegeB, supabase: mock });
    assert.equal(ctxB.collegeId, collegeB);
    assert.equal(ctxB.teacherId, "teacher-rec-b");
    assert.equal(ctxB.collegeLogoPath, "2222/logo.png");
  });

  it("requireSuperAdmin allows platform_admins and rejects regular users", async () => {
    const superMock = createMockSupabase({
      user: { id: "sa-1", email: "sa@platform.test" },
      platformAdmins: ["sa-1"],
      colleges: [],
      memberships: [],
      teachers: [],
    });
    const sa = await requireSuperAdmin(superMock);
    assert.equal(sa.isSuperAdmin, true);

    const regularMock = createMockSupabase({
      user: { id: "u-1", email: "user@test.com" },
      platformAdmins: [],
      colleges: [],
      memberships: [],
      teachers: [],
    });
    await assert.rejects(
      () => requireSuperAdmin(regularMock),
      (err: any) => err instanceof AuthError && err.status === 403
    );

    const anonMock = createMockSupabase({
      user: null,
      platformAdmins: [],
      colleges: [],
      memberships: [],
      teachers: [],
    });
    assert.equal(await getSessionUser(anonMock), null);
  });

  it("removes Firebase Auth imports from auth, login, middleware, and teacher provisioning routes", () => {
    const filesToCheck = [
      "lib/auth.ts",
      "lib/client-auth.ts",
      "middleware.ts",
      "app/login/page.tsx",
      "app/api/auth/session/route.ts",
      "app/api/auth/logout/route.ts",
      "app/api/auth/me/route.ts",
      "app/api/owner/teachers/route.ts",
      "app/api/owner/teachers/[id]/status/route.ts",
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.doesNotMatch(content, /firebase\/auth|firebase-admin|__session/, `${rel} still references Firebase Auth or __session`);
    }
  });
});
