import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { getActiveYearId } from "./active-year.ts";

describe("getActiveYearId", () => {
  it("prioritizes query parameter over cookie and DB", async () => {
    const req = new NextRequest("http://localhost:3000/api/owner/classes?yearId=2028", {
      headers: { cookie: "tcm_year=2027" },
    });
    const result = await getActiveYearId(req, null, {
      fetchActiveYearFromDb: async () => "2026",
    });
    assert.equal(result.yearId, "2028");
    assert.equal(result.errorResponse, undefined);
  });

  it("uses cookie when query parameter is absent", async () => {
    const req = new NextRequest("http://localhost:3000/api/owner/classes", {
      headers: { cookie: "tcm_year=2027" },
    });
    const result = await getActiveYearId(req, null, {
      fetchActiveYearFromDb: async () => "2026",
    });
    assert.equal(result.yearId, "2027");
    assert.equal(result.errorResponse, undefined);
  });

  it("uses active year from DB when query and cookie are absent", async () => {
    const req = new NextRequest("http://localhost:3000/api/owner/classes");
    const result = await getActiveYearId(req, null, {
      fetchActiveYearFromDb: async () => "2027",
    });
    assert.equal(result.yearId, "2027");
    assert.equal(result.errorResponse, undefined);
  });

  it("returns 400 error when no query, cookie, or DB active year exists (never defaults to literal year)", async () => {
    const req = new NextRequest("http://localhost:3000/api/owner/classes");
    const result = await getActiveYearId(req, null, {
      fetchActiveYearFromDb: async () => null,
    });
    assert.equal(result.yearId, undefined);
    assert.ok(result.errorResponse, "Expected 400 errorResponse");
    assert.equal(result.errorResponse.status, 400);
    const body = await result.errorResponse.json();
    assert.match(body.error, /No active academic year/i);
  });
});
