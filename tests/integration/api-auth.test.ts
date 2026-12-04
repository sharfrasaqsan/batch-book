import { describe, it, expect } from "vitest";
import { ACTIVE_COLLEGE_COOKIE_NAME, AuthError } from "@/lib/auth";

describe("API Authentication Guard", () => {
  it("uses tcm_college cookie and AuthError status codes", () => {
    expect(ACTIVE_COLLEGE_COOKIE_NAME).toBe("tcm_college");
    const unauth = new AuthError(401, "Authentication required.");
    expect(unauth.status).toBe(401);
    const forbidden = new AuthError(403, "Forbidden");
    expect(forbidden.status).toBe(403);
  });
});
