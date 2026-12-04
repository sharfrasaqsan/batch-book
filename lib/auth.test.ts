import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ACTIVE_COLLEGE_COOKIE_NAME, AuthError } from "./auth.ts";

describe("Authentication & Cookie Constants", () => {
  test("exports ACTIVE_COLLEGE_COOKIE_NAME and AuthError", () => {
    assert.equal(ACTIVE_COLLEGE_COOKIE_NAME, "tcm_college");
    const err = new AuthError(403, "Suspended");
    assert.equal(err.status, 403);
    assert.equal(err.message, "Suspended");
  });
});
