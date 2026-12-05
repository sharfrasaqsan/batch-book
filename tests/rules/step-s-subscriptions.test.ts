import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AuthError, requireCollegeRole } from "../../lib/auth.ts";
import { computeCollegeAccessState, computePaymentPeriod } from "../../lib/subscriptions.ts";

const migrationSql = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/20261204000006_college_subscriptions.sql"),
  "utf8"
);

describe("Step S Platform Subscriptions: RLS, Access Lock & E2E Lifecycle", () => {
  it("enables RLS on every new Step S table and grants >= 1 policy", () => {
    const tables = [...migrationSql.matchAll(/CREATE TABLE public\.([a-z_]+)\s*\(/g)].map(
      (m) => m[1]
    );
    assert.deepEqual(tables.sort(), [
      "plans",
      "platform_counters",
      "platform_settings",
      "subscription_payments",
      "subscription_reminder_log",
      "subscriptions",
    ]);

    for (const tbl of tables) {
      assert.match(
        migrationSql,
        new RegExp(`ALTER TABLE public\\.${tbl}\\s+ENABLE ROW LEVEL SECURITY;`),
        `${tbl} must enable RLS`
      );
      assert.match(
        migrationSql,
        new RegExp(`CREATE POLICY\\s+[a-z0-9_]+\\s+ON\\s+public\\.${tbl}\\b`),
        `${tbl} must have at least 1 RLS policy`
      );
      assert.match(
        migrationSql,
        new RegExp(`REVOKE ALL ON TABLE[\\s\\S]*?public\\.${tbl}[\\s\\S]*?FROM anon`),
        `${tbl} must revoke anon access`
      );
    }
  });

  it("keeps subscription tables inaccessible to teachers and subscription_payments immutable", () => {
    assert.equal(
      migrationSql.match(/CREATE POLICY\s+\S+\s+ON\s+public\.(plans|subscriptions|subscription_payments|platform_settings)[^;]*?teacher/i),
      null,
      "Teachers must have zero access to subscription tables"
    );
    assert.match(
      migrationSql,
      /CREATE TRIGGER trg_subscription_payments_immutable[\s\S]*?BEFORE UPDATE OR DELETE ON public\.subscription_payments/,
      "subscription_payments must block UPDATE/DELETE via trigger"
    );
    assert.match(
      migrationSql,
      /CREATE OR REPLACE FUNCTION public\.is_member[\s\S]*?college_access_state\(p_college_id\) IN \('trial', 'active', 'grace', 'complimentary'\)/,
      "is_member must enforce college_access_state"
    );
  });

  it("refuses locked colleges on normal data routes while allowing owner Subscription routes", async () => {
    const collegeId = "col-locked-1";
    const mockSupabase: any = {
      auth: {
        async getUser() {
          return { data: { user: { id: "owner-1", email: "owner@test.lk" } }, error: null };
        },
      },
      async rpc(fn: string) {
        if (fn === "college_access_state") return { data: "locked", error: null };
        return { data: null, error: null };
      },
      from(table: string) {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          in() {
            return this;
          },
          async maybeSingle() {
            if (table === "colleges") {
              return {
                data: { id: collegeId, name: "Locked College", logo_path: null, status: "active" },
                error: null,
              };
            }
            return { data: null, error: null };
          },
          then(resolve: any) {
            if (table === "memberships") {
              resolve({
                data: [{ id: "m1", role: "owner", active: true, college_id: collegeId }],
                error: null,
              });
            } else {
              resolve({ data: [], error: null });
            }
          },
        };
      },
    };

    // Normal data route: refused with 403
    await assert.rejects(
      () => requireCollegeRole(["owner"], { collegeIdCookie: collegeId, supabase: mockSupabase }),
      (err: any) => err instanceof AuthError && err.status === 403 && /locked/i.test(err.message)
    );

    // Owner subscription route: allowed
    const ctx = await requireCollegeRole(["owner"], {
      collegeIdCookie: collegeId,
      supabase: mockSupabase,
      allowLockedOrSuspended: true,
    });
    assert.equal(ctx.collegeId, collegeId);
    assert.equal(ctx.accessState, "locked");
  });

  it("owner receipt PDF route enforces collegeId match (owner A cannot read college B receipt)", () => {
    const ownerReceiptFile = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/owner/subscription/receipt/[receiptNo]/pdf/route.tsx"),
      "utf8"
    );
    assert.match(ownerReceiptFile, /data\.collegeId\s*!==\s*ctx\.collegeId/);
    assert.match(ownerReceiptFile, /requireCollegeRole\(\["owner"\]/);
  });

  it("E2E lifecycle: 14-day trial -> grace -> locked -> record payment -> active", () => {
    // Day 0: Created with 14-day trial
    const trialEndsOn = "2026-01-15";
    let paidThrough: string | null = null;
    let anchorDate: string | null = null;

    assert.equal(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn,
        paidThrough,
        graceDays: 7,
        now: new Date("2026-01-10T10:00:00Z"),
      }).state,
      "trial"
    );

    // Day 17: Grace period
    assert.equal(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn,
        paidThrough,
        graceDays: 7,
        now: new Date("2026-01-18T10:00:00Z"),
      }).state,
      "grace"
    );

    // Day 25: Locked
    assert.equal(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn,
        paidThrough,
        graceDays: 7,
        now: new Date("2026-01-25T10:00:00Z"),
      }).state,
      "locked"
    );

    // Record payment on 2026-01-25 for 1 monthly cycle -> active through 2026-02-24
    const period = computePaymentPeriod({
      currentAnchorDate: anchorDate,
      currentPaidThrough: paidThrough,
      billingCycle: "monthly",
      paidOn: "2026-01-25",
      today: "2026-01-25",
      periodsCovered: 1,
    });
    paidThrough = period.paidThrough;
    anchorDate = period.anchorDate;

    assert.equal(paidThrough, "2026-02-24");
    assert.equal(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn,
        paidThrough,
        graceDays: 7,
        now: new Date("2026-01-25T10:00:00Z"),
      }).state,
      "active"
    );
  });
});
