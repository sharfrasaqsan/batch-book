import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const STEP_I_ROUTES = [
  "app/api/owner/timetable/clash-check/route.ts",
  "app/api/owner/timetable/slots/route.ts",
  "app/api/owner/timetable/slots/[id]/route.ts",
  "app/api/owner/timetable/sessions/route.ts",
  "app/api/owner/requests/route.ts",
  "app/api/owner/requests/[id]/resolve/route.ts",
  "app/api/teacher/today/route.ts",
  "app/api/teacher/timetable/slots/route.ts",
  "app/api/teacher/timetable/slots/[id]/route.ts",
  "app/api/teacher/sessions/makeup/route.ts",
  "app/api/teacher/sessions/[id]/mark/route.ts",
  "app/api/teacher/sessions/[id]/correction-request/route.ts",
  "app/api/teacher/classes/route.ts",
];

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("Step I Timetable, Marking & Teacher Isolation", () => {
  it("all Step I routes remove Firebase/Firestore and use requireCollegeRole", () => {
    for (const rel of STEP_I_ROUTES) {
      const content = read(rel);
      assert.doesNotMatch(
        content,
        /firebase-admin|adminDb|server-cache|firestore-metrics/,
        `${rel} still references Firebase/Firestore`
      );
      assert.match(content, /requireCollegeRole\(/, `${rel} must call requireCollegeRole`);
    }
  });

  it("timetable, makeup, marking, and correction routes delegate to Step E Postgres RPCs", () => {
    assert.match(read("app/api/owner/timetable/clash-check/route.ts"), /\.rpc\("check_schedule_clash"/);
    assert.match(read("app/api/owner/timetable/slots/route.ts"), /\.rpc\("create_slot"/);
    assert.match(read("app/api/owner/timetable/slots/[id]/route.ts"), /\.rpc\("update_slot"/);
    assert.match(read("app/api/owner/timetable/sessions/route.ts"), /\.rpc\("create_makeup_session"/);
    assert.match(read("app/api/owner/requests/[id]/resolve/route.ts"), /\.rpc\("approve_correction"/);

    assert.match(read("app/api/teacher/timetable/slots/route.ts"), /\.rpc\("create_slot"/);
    assert.match(read("app/api/teacher/timetable/slots/[id]/route.ts"), /\.rpc\("update_slot"/);
    assert.match(read("app/api/teacher/sessions/makeup/route.ts"), /\.rpc\("create_makeup_session"/);
    assert.match(read("app/api/teacher/sessions/[id]/mark/route.ts"), /\.rpc\("mark_session"/);
  });

  it("teacher routes enforce own-teacher isolation and read students only from teacher_class_students view", () => {
    const teacherClasses = read("app/api/teacher/classes/route.ts");
    assert.match(teacherClasses, /\.eq\("teacher_id", ctx\.teacherId\)/);
    assert.match(teacherClasses, /\.from\("teacher_class_students"\)/);
    assert.doesNotMatch(teacherClasses, /\.from\("students"\)|\.from\("fee_records"\)/);

    const teacherToday = read("app/api/teacher/today/route.ts");
    assert.match(teacherToday, /\.eq\("teacher_id", ctx\.teacherId\)/);

    const teacherSlots = read("app/api/teacher/timetable/slots/route.ts");
    assert.match(teacherSlots, /\.eq\("classes\.teacher_id", ctx\.teacherId\)/);
    assert.match(teacherSlots, /\.eq\("teacher_id", ctx\.teacherId\)/);

    const correctionReq = read("app/api/teacher/sessions/[id]/correction-request/route.ts");
    assert.match(correctionReq, /session\.teacher_id !== ctx\.teacherId/);
  });

  it("teacher timetable edits notify college owners only when role is teacher", () => {
    for (const rel of [
      "app/api/teacher/timetable/slots/route.ts",
      "app/api/teacher/timetable/slots/[id]/route.ts",
    ]) {
      const content = read(rel);
      assert.match(content, /if \(ctx\.role === "teacher"\)/);
      assert.match(content, /notifyCollegeOwners\(/);
    }
  });
});
