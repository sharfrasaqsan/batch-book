import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AuthError, requireCollegeRole } from "../../lib/auth.ts";
import { createCollegeWithOwner, removeSuperAdmin } from "../../lib/platform.ts";

interface Store {
  colleges: any[];
  academic_years: any[];
  grades: any[];
  profiles: any[];
  memberships: any[];
  platform_admins: any[];
  teachers: any[];
  audit_log: any[];
  plans?: any[];
  platform_settings?: any[];
  subscriptions?: any[];
  authUsers: Array<{ id: string; email: string; user_metadata?: any }>;
  failRpc?: boolean;
}

function createInMemoryAdmin(store: Store): any {
  return {
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: store.authUsers }, error: null };
        },
        async createUser({ email, user_metadata }: any) {
          const user = { id: `u-${store.authUsers.length + 1}`, email, user_metadata };
          store.authUsers.push(user);
          return { data: { user }, error: null };
        },
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
    },
    async rpc(fn: string, args: any) {
      if (store.failRpc) {
        return { data: null, error: { message: "Simulated RPC failure" } };
      }
      if (fn === "create_college_defaults") {
        for (let g = 1; g <= 13; g++) {
          store.grades.push({ college_id: args.p_college_id, number: g, name: `Grade ${g}` });
        }
      }
      return { data: null, error: null };
    },
    from(table: string) {
      const filters: Array<(r: any) => boolean> = [];
      let op: "select" | "insert" | "upsert" | "delete" = "select";
      let payload: any = null;

      const api: any = {
        select() {
          return api;
        },
        insert(row: any) {
          op = "insert";
          payload = row;
          return api;
        },
        upsert(row: any) {
          op = "upsert";
          payload = row;
          return api;
        },
        delete() {
          op = "delete";
          return api;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return api;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return api;
        },
        async single() {
          const res = await exec();
          const row = Array.isArray(res.data) ? res.data[0] : res.data;
          return { data: row ?? null, error: res.error };
        },
        async maybeSingle() {
          const res = await exec();
          const row = Array.isArray(res.data) ? res.data[0] : res.data;
          return { data: row ?? null, error: res.error };
        },
        then(resolve: any) {
          exec().then(resolve);
        },
      };

      async function exec() {
        if (store.failRpc && op === "insert" && table === "memberships") {
          return { data: null, error: { message: "Simulated membership failure" } };
        }
        const arr = ((store as any)[table] || []) as any[];
        if (op === "insert") {
          const row = { id: `${table}-${arr.length + 1}`, created_at: new Date().toISOString(), ...payload };
          arr.push(row);
          return { data: row, error: null };
        }
        if (op === "upsert") {
          const row = { id: `${table}-${arr.length + 1}`, ...payload };
          arr.push(row);
          return { data: row, error: null };
        }
        if (op === "delete") {
          const remaining = arr.filter((r) => !filters.every((f) => f(r)));
          (store as any)[table] = remaining;
          return { data: null, error: null };
        }
        return { data: arr.filter((r) => filters.every((f) => f(r))), error: null };
      }

      return api;
    },
  };
}

describe("Step G Platform Super Admin & Multi-College Provisioning", () => {
  it("creates two colleges with two owners and proves strict owner isolation", async () => {
    const store: Store = {
      colleges: [],
      academic_years: [],
      grades: [],
      profiles: [],
      memberships: [],
      platform_admins: [{ user_id: "super-1" }],
      teachers: [],
      audit_log: [],
      authUsers: [],
    };
    const admin = createInMemoryAdmin(store);

    const res1 = await createCollegeWithOwner(
      admin,
      {
        name: "Alpha College",
        slug: "alpha-college",
        timezone: "Asia/Colombo",
        ownerFullName: "Owner Alpha",
        ownerEmail: "alpha@college.lk",
      },
      "super-1",
      "https://app.test"
    );

    const res2 = await createCollegeWithOwner(
      admin,
      {
        name: "Beta College",
        slug: "beta-college",
        timezone: "Asia/Colombo",
        ownerFullName: "Owner Beta",
        ownerEmail: "beta@college.lk",
      },
      "super-1",
      "https://app.test"
    );

    assert.equal(store.colleges.length, 2);
    assert.equal(store.grades.length, 0);
    assert.equal(store.academic_years.length, 0);
    assert.equal(store.audit_log.length, 2);

    // Simulate Owner 1 session
    const owner1Client: any = {
      ...admin,
      auth: { async getUser() { return { data: { user: { id: res1.ownerUserId, email: "alpha@college.lk" } }, error: null }; } },
    };
    const ctx1 = await requireCollegeRole(["owner"], { collegeIdCookie: res1.college.id, supabase: owner1Client });
    assert.equal(ctx1.collegeId, res1.college.id);
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: res2.college.id, supabase: owner1Client }),
      (err: any) => err instanceof AuthError && err.status === 403
    );

    // Simulate Owner 2 session
    const owner2Client: any = {
      ...admin,
      auth: { async getUser() { return { data: { user: { id: res2.ownerUserId, email: "beta@college.lk" } }, error: null }; } },
    };
    const ctx2 = await requireCollegeRole(["owner"], { collegeIdCookie: res2.college.id, supabase: owner2Client });
    assert.equal(ctx2.collegeId, res2.college.id);
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: res1.college.id, supabase: owner2Client }),
      (err: any) => err instanceof AuthError && err.status === 403
    );

    // Super admin without membership is refused on college student/fee/salary/timetable endpoints
    const superClient: any = {
      ...admin,
      auth: { async getUser() { return { data: { user: { id: "super-1", email: "sa@platform.lk" } }, error: null }; } },
    };
    await assert.rejects(
      () => requireCollegeRole(["owner", "teacher"], { collegeIdCookie: res1.college.id, supabase: superClient }),
      (err: any) => err instanceof AuthError && err.status === 403
    );
  });

  it("cleans up college if a downstream step fails (never leaves half-created college)", async () => {
    const store: Store = {
      colleges: [],
      academic_years: [],
      grades: [],
      profiles: [],
      memberships: [],
      platform_admins: [],
      teachers: [],
      audit_log: [],
      authUsers: [],
      failRpc: true,
    };
    const admin = createInMemoryAdmin(store);

    await assert.rejects(() =>
      createCollegeWithOwner(
        admin,
        {
          name: "Broken College",
          slug: "broken-college",
          timezone: "Asia/Colombo",
          ownerFullName: "Owner",
          ownerEmail: "broken@college.lk",
        },
        "super-1",
        "https://app.test"
      )
    );

    assert.equal(store.colleges.length, 0, "Failed college creation must clean up college row");
  });

  it("refuses removing the last super admin", async () => {
    const store: Store = {
      colleges: [],
      academic_years: [],
      grades: [],
      profiles: [],
      memberships: [],
      platform_admins: [{ user_id: "sa-1" }, { user_id: "sa-2" }],
      teachers: [],
      audit_log: [],
      authUsers: [],
    };
    const admin = createInMemoryAdmin(store);

    await removeSuperAdmin(admin, "sa-2");
    assert.equal(store.platform_admins.length, 1);

    await assert.rejects(
      () => removeSuperAdmin(admin, "sa-1"),
      /last super admin/i
    );
  });

  it("platform API routes never query tenant student, fee, salary, or timetable tables or impersonate", () => {
    const apiDir = path.join(process.cwd(), "app", "api", "platform");
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
      );

    for (const file of walk(apiDir)) {
      const content = fs.readFileSync(file, "utf8");
      assert.doesNotMatch(
        content,
        /from\(["'](students|student_years|enrolments|fee_records|salary_records|invoices|sessions|slots)["']\)/,
        `${file} must not query tenant student/fee/salary/timetable tables`
      );
      assert.doesNotMatch(content, /impersonat/i, `${file} must not implement impersonation`);
    }
  });
});
