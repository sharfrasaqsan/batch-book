import { describe, it, expect } from "vitest";
import sitemap from "../../../app/sitemap";
import robots from "../../../app/robots";

describe("Marketing SEO: sitemap & robots", () => {
  it("sitemap returns /, /features, /pricing, /guide, /security, /demo, /contact, /terms, and /privacy", () => {
    const sm = sitemap();
    const paths = sm.map((entry) => new URL(entry.url).pathname);
    expect(paths).toEqual([
      "/",
      "/features",
      "/pricing",
      "/guide",
      "/security",
      "/demo",
      "/contact",
      "/terms",
      "/privacy",
    ]);
  });

  it("robots allows public pages and disallows authenticated/app routes", () => {
    const rb = robots();
    const rule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(rule.allow).toEqual([
      "/",
      "/features",
      "/pricing",
      "/guide",
      "/security",
      "/demo",
      "/contact",
      "/terms",
      "/privacy",
    ]);
    for (const dis of [
      "/dashboard",
      "/owner",
      "/teacher",
      "/platform",
      "/api",
      "/auth",
      "/choose-college",
      "/reset-password",
      "/login",
    ]) {
      expect(rule.disallow).toContain(dis);
    }
  });
});
