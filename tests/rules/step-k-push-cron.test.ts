import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { runDailyCron, getLocalDateParts } from "../../lib/cron-daily.ts";

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("Step K Web Push, Notifications & Daily Cron", () => {
  it("replaces firebase-messaging-sw.js with sw.js push/notificationclick handlers", () => {
    assert.equal(fs.existsSync(path.join(process.cwd(), "public/firebase-messaging-sw.js")), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), "lib/fcm-client.ts")), false);

    const sw = read("public/sw.js");
    assert.match(sw, /addEventListener\("push"/);
    assert.match(sw, /showNotification/);
    assert.match(sw, /addEventListener\("notificationclick"/);
  });

  it("PushPermissionPrompt uses lib/push-client and includes iPhone Add to Home Screen help", () => {
    const prompt = read("components/notifications/PushPermissionPrompt.tsx");
    assert.match(prompt, /lib\/push-client/);
    assert.match(prompt, /Add to Home Screen/);
  });

  it("notification routes enforce requireCollegeRole and scope by college_id and user_id", () => {
    for (const rel of [
      "app/api/notifications/route.ts",
      "app/api/notifications/subscribe/route.ts",
      "app/api/notifications/read-all/route.ts",
      "app/api/notifications/[id]/read/route.ts",
    ]) {
      const content = read(rel);
      assert.doesNotMatch(content, /firebase-admin|adminDb|server-cache/);
      assert.match(content, /requireCollegeRole\(/);
      assert.match(content, /college_id/);
    }
  });

  it("cron route uses timingSafeEqual on Bearer CRON_SECRET and fails closed", () => {
    const cronRoute = read("app/api/cron/daily/route.ts");
    assert.match(cronRoute, /timingSafeEqual/);
    assert.match(cronRoute, /CRON_SECRET/);
    assert.match(cronRoute, /status: 500/);
    assert.match(cronRoute, /status: 401/);
  });

  it("a failing college in runDailyCron does not block subsequent colleges, and notifications never cross colleges", async () => {
    const sentNotifications: Array<{ userId: string; collegeId: string; title: string }> = [];

    const mockAdmin: any = {
      from(table: string) {
        let collegeFilter: string | null = null;
        let op: "select" | "update" | "upsert" = "select";
        const api: any = {
          select() { return api; },
          update() { op = "update"; return api; },
          upsert() { op = "upsert"; return api; },
          eq(col: string, val: string) {
            if (col === "college_id") collegeFilter = val;
            return api;
          },
          lt() { return api; },
          lte() { return api; },
          in() { return api; },
          order() { return api; },
          limit() { return api; },
          maybeSingle() { return Promise.resolve({ data: null, error: null }); },
          then(resolve: any) {
            if (table === "colleges") {
              resolve({
                data: [
                  { id: "col-fail", slug: "failing-college", timezone: "Asia/Colombo", status: "active" },
                  { id: "col-ok", slug: "healthy-college", timezone: "Asia/Colombo", status: "active" },
                ],
                error: null,
              });
              return;
            }
            if (collegeFilter === "col-fail" && table === "sessions" && op === "update") {
              resolve({ data: null, error: { message: "Simulated DB error in col-fail" } });
              return;
            }
            if (collegeFilter === "col-ok" && table === "sessions" && op === "select") {
              resolve({
                data: [
                  {
                    id: "sess-1",
                    session_date: "2026-12-07",
                    teacher_id: "t-1",
                    teachers: { user_id: "user-t1" },
                    classes: { name: "Grade 10 Maths" },
                  },
                ],
                error: null,
              });
              return;
            }
            if (collegeFilter === "col-ok" && table === "fee_records") {
              resolve({
                data: [{ student_id: "s-1", amount: 2500 }],
                error: null,
              });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return api;
      },
    };

    // Monday 2026-12-07 14:30 UTC (20:00 Asia/Colombo)
    const monday = new Date("2026-12-07T14:30:00Z");
    const parts = getLocalDateParts(monday, "Asia/Colombo");
    assert.equal(parts.isMonday, true);

    const results = await runDailyCron({
      adminClient: mockAdmin,
      now: monday,
      sendNotify: async (userId, collegeId, title) => {
        sentNotifications.push({ userId, collegeId, title });
        return "n-1";
      },
      sendNotifyOwners: async (collegeId, title) => {
        sentNotifications.push({ userId: "owner-col-ok", collegeId, title });
        return 1;
      },
    });

    assert.equal(results.length, 2);
    assert.equal(results[0].collegeId, "col-fail");
    assert.equal(results[0].status, "error");
    assert.equal(results[1].collegeId, "col-ok");
    assert.equal(results[1].status, "ok");
    assert.equal(results[1].remindersSent, 1);
    assert.equal(results[1].mondaySummarySent, true);
    assert.ok(sentNotifications.every((n) => n.collegeId === "col-ok"));
  });
});
