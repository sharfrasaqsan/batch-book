import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { dateToMonthKey, monthKeyToDate } from "../../lib/db/index.ts";

const PORTED_FILES = [
  "lib/active-year.ts",
  "app/api/owner/years/route.ts",
  "app/api/owner/years/select/route.ts",
  "app/api/owner/years/[year]/route.ts",
  "app/api/owner/years/start-next-year/route.ts",
  "app/api/owner/settings/academic/route.ts",
  "app/api/owner/teachers/route.ts",
  "app/api/owner/teachers/[id]/route.ts",
  "app/api/owner/teachers/[id]/status/route.ts",
  "app/api/owner/teachers/photo/route.ts",
  "app/api/owner/students/route.ts",
  "app/api/owner/students/[id]/route.ts",
  "app/api/owner/fees/admission/[studentId]/route.ts",
  "app/api/owner/classes/route.ts",
  "app/api/owner/classes/[id]/route.ts",
  "app/api/owner/classes/[id]/terms/route.ts",
  "app/api/owner/classes/[id]/enrolments/route.ts",
  "app/api/owner/classes/[id]/enrolments/[studentId]/route.ts",
];

describe("Step H Data Layer Port Verification", () => {
  it("removes all firebase-admin, adminDb, and server-cache imports from ported files", () => {
    for (const rel of PORTED_FILES) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.doesNotMatch(
        content,
        /firebase-admin|adminDb|adminStorage|server-cache|firestore-metrics/,
        `${rel} still references Firebase/Firestore or server-cache`
      );
    }
  });

  it("every ported API route uses requireCollegeRole and scopes queries by college_id", () => {
    const routes = PORTED_FILES.filter((f) => f.startsWith("app/api/"));
    for (const rel of routes) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.match(content, /requireCollegeRole\(/, `${rel} must call requireCollegeRole`);
      if (rel.endsWith("photo/route.ts")) {
        assert.match(content, /\$\{ctx\.collegeId\}\//, `${rel} must prefix storage path with collegeId`);
      } else {
        assert.match(content, /college_id/, `${rel} must filter by college_id`);
      }
    }
  });

  it("students route enforces 50-per-page cursor paging and immutable joined_at", () => {
    const studentsList = fs.readFileSync(
      path.join(process.cwd(), "app/api/owner/students/route.ts"),
      "utf8"
    );
    assert.match(studentsList, /PAGE_SIZE = 50/);
    assert.match(studentsList, /nextCursor/);

    const studentDetail = fs.readFileSync(
      path.join(process.cwd(), "app/api/owner/students/[id]/route.ts"),
      "utf8"
    );
    assert.doesNotMatch(studentDetail, /joined_at\s*:/, "PUT/PATCH must not overwrite joined_at");
  });

  it("lib/db month helpers convert YYYY-MM <-> YYYY-MM-01 accurately", () => {
    assert.equal(monthKeyToDate("2026-11"), "2026-11-01");
    assert.equal(monthKeyToDate("2026-11-15"), "2026-11-01");
    assert.equal(dateToMonthKey("2026-11-01"), "2026-11");
  });
});
