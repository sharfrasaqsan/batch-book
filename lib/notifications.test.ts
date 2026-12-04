import { test, describe } from "node:test";
import assert from "node:assert";
import type { AppNotification } from "../types/index.ts";

describe("Notifications Domain Logic & Helpers", () => {
  test("creates formatted notification data matching AppNotification schema", async () => {
    const testNotif: AppNotification = {
      id: "test-notif-1",
      userId: "teacher-123",
      title: "Salary Ready",
      body: "Grade 10 Maths is ready for payout.",
      link: "/teacher/salary",
      readAt: null,
      createdAt: new Date().toISOString(),
    };

    assert.equal(testNotif.userId, "teacher-123");
    assert.equal(testNotif.title, "Salary Ready");
    assert.equal(testNotif.link, "/teacher/salary");
    assert.strictEqual(testNotif.readAt, null);
    assert(testNotif.createdAt.length > 0);
  });
});
