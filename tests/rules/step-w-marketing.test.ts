import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getDemoWhatsAppUrl } from "../../content/site.ts";

describe("Step W Platform Marketing Site & Routing", () => {
  it("home page (/) is static and does not read session or cookies", () => {
    const home = fs.readFileSync(
      path.resolve(process.cwd(), "app/(marketing)/page.tsx"),
      "utf8"
    );
    assert.match(home, /export const dynamic\s*=\s*"force-static"/);
    assert.equal(home.includes("getSessionUser"), false);
    assert.equal(home.includes("cookies("), false);
    assert.equal(fs.existsSync(path.resolve(process.cwd(), "app/page.tsx")), false);
  });

  it("/dashboard handles role-based redirects and middleware forwards /login when signed in", () => {
    const dashboard = fs.readFileSync(
      path.resolve(process.cwd(), "app/dashboard/page.tsx"),
      "utf8"
    );
    assert.match(dashboard, /redirect\("\/login"\)/);
    assert.match(dashboard, /redirect\("\/platform"\)/);
    assert.match(dashboard, /redirect\("\/owner"\)/);
    assert.match(dashboard, /redirect\("\/teacher"\)/);
    assert.match(dashboard, /redirect\("\/choose-college"\)/);

    const mw = fs.readFileSync(path.resolve(process.cwd(), "middleware.ts"), "utf8");
    assert.match(mw, /pathname === "\/login" && user/);
    assert.match(mw, /"\/dashboard"/);
  });

  it("marks /login, /reset-password, and /choose-college as noindex", () => {
    for (const dir of ["login", "reset-password", "choose-college"]) {
      const layout = fs.readFileSync(
        path.resolve(process.cwd(), `app/${dir}/layout.tsx`),
        "utf8"
      );
      assert.match(layout, /index:\s*false/);
      assert.match(layout, /follow:\s*false/);
    }
  });

  it("sitemap and robots files exist with /, /terms, /privacy and disallow app routes", () => {
    const smFile = fs.readFileSync(path.resolve(process.cwd(), "app/sitemap.ts"), "utf8");
    assert.match(smFile, /\/terms/);
    assert.match(smFile, /\/privacy/);

    const rbFile = fs.readFileSync(path.resolve(process.cwd(), "app/robots.ts"), "utf8");
    for (const dis of ["/owner", "/teacher", "/platform", "/api", "/auth", "/choose-college", "/reset-password", "/login"]) {
      assert.ok(rbFile.includes(`"${dis}"`), `robots.ts must disallow ${dis}`);
    }
  });

  it("getDemoWhatsAppUrl hides link when missing and formats prefilled message when set", () => {
    const emptyUrl = getDemoWhatsAppUrl({
      siteUrl: "https://example.com",
      productName: "Tutorial College Manager",
      contactWhatsapp: "",
      contactPhone: "",
      contactEmail: "",
      supabaseRegion: "Singapore",
    });
    assert.equal(emptyUrl, null);

    const validUrl = getDemoWhatsAppUrl({
      siteUrl: "https://example.com",
      productName: "Tutorial College Manager",
      contactWhatsapp: "+94 77 123 4567",
      contactPhone: "",
      contactEmail: "",
      supabaseRegion: "Singapore",
    });
    assert.ok(validUrl?.startsWith("https://wa.me/94771234567?text="));
    assert.ok(decodeURIComponent(validUrl!).includes("Hi, I would like a demo of Tutorial College Manager for my tutorial college."));
  });
});
