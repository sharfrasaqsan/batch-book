import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { GET as cronGet } from "../../app/api/cron/daily/route";

describe("Cron Endpoint Auth (/api/cron/daily)", () => {
  it("returns 401 without Authorization header or with wrong CRON_SECRET", async () => {
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret-12345";
    try {
      const reqNoAuth = new NextRequest("http://localhost:3000/api/cron/daily");
      const resNoAuth = await cronGet(reqNoAuth);
      expect(resNoAuth.status).toBe(401);

      const reqBadAuth = new NextRequest("http://localhost:3000/api/cron/daily", {
        headers: { authorization: "Bearer wrong-secret" },
      });
      const resBadAuth = await cronGet(reqBadAuth);
      expect(resBadAuth.status).toBe(401);
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });
});
