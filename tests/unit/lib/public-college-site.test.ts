import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MARKETING_PLANS } from "@/content/pricing";
import { getPlanEntitlements } from "@/lib/subscriptions";
import {
  buildCollegePublicUrl,
  buildRootAppUrl,
  extractCollegeSlugFromHost,
} from "@/lib/tenant-domain";
import {
  buildThemeFromRgb,
  extractCollegeThemeFromLogoBytes,
} from "@/lib/logo-theme";

const ROOT = process.cwd();

describe("Public College Site Template & Unlimited Plan Entitlement", () => {
  it("adds public college website to the last pricing plan (Unlimited) and excludes it from Starter/Growth", () => {
    const starter = MARKETING_PLANS[0];
    const growth = MARKETING_PLANS[1];
    const unlimited = MARKETING_PLANS[MARKETING_PLANS.length - 1];

    expect(unlimited.id).toBe("unlimited");
    expect(unlimited.features).toContain("Public college website & timetable page");
    expect(starter.excludedFeatures).toContain("Public college website & timetable page");
    expect(growth.excludedFeatures).toContain("Public college website & timetable page");
  });

  it("getPlanEntitlements grants publicSite only to Unlimited / Complimentary", () => {
    expect(getPlanEntitlements("Starter").publicSite).toBe(false);
    expect(getPlanEntitlements("Growth").publicSite).toBe(false);
    expect(getPlanEntitlements("Unlimited").publicSite).toBe(true);
    expect(getPlanEntitlements("Starter", true).publicSite).toBe(true);
  });

  it("/c/[slug] requires active + public_site_enabled and never queries private student/fee/salary tables", () => {
    const loaderSrc = fs.readFileSync(path.join(ROOT, "lib/public-college.ts"), "utf8");
    expect(loaderSrc).toContain("public_site_enabled");
    expect(loaderSrc).not.toMatch(/from\(["'](students|fee_records|salary_records|enrolments)["']\)/);

    for (const rel of [
      "app/c/[slug]/page.tsx",
      "app/c/[slug]/timetable/page.tsx",
      "app/c/[slug]/classes/page.tsx",
      "app/c/[slug]/teachers/page.tsx",
      "app/c/[slug]/contact/page.tsx",
    ]) {
      const pageSrc = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(pageSrc).toContain("notFound()");
    }
  });

  it("Super Admin college PATCH route supports toggling publicSiteEnabled ON/OFF", () => {
    const routeSrc = fs.readFileSync(
      path.join(ROOT, "app/api/platform/colleges/[id]/route.ts"),
      "utf8"
    );
    expect(routeSrc).toContain("publicSiteEnabled: z.boolean().optional()");
    expect(routeSrc).toContain("updateData.public_site_enabled = parsed.data.publicSiteEnabled");
  });

  it("uses <college-slug>.<sitename> subdomain URLs instead of /c/[slug]", () => {
    expect(extractCollegeSlugFromHost("nalanda.sitename.com", "sitename.com")).toBe("nalanda");
    expect(extractCollegeSlugFromHost("nalanda.localhost:3000", null)).toBe("nalanda");
    expect(extractCollegeSlugFromHost("www.sitename.com", "sitename.com")).toBeNull();
    expect(buildCollegePublicUrl("nalanda", "sitename.com")).toBe("https://nalanda.sitename.com");
    expect(buildCollegePublicUrl("nalanda", null, "localhost:3000")).toBe(
      "http://nalanda.localhost:3000"
    );
    expect(buildRootAppUrl("/login", "sitename.com")).toBe("https://sitename.com/login");

    const mwSrc = fs.readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
    expect(mwSrc).toContain('"/c/:path*"');
    expect(mwSrc).toContain("NextResponse.redirect(target, 308)");
    expect(mwSrc).toContain("`/c/${collegeSlug}${pathname}`");
  });

  it("extracts brand palette from SVG/PNG college logo and falls back to default when missing or grayscale", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><rect fill="#E11D48" width="10" height="10"/></svg>`;
    const svgTheme = extractCollegeThemeFromLogoBytes(Buffer.from(svg, "utf8"), "logo.svg");
    expect(svgTheme.source).toBe("logo");
    expect(svgTheme.primaryHex).toBe("#E11D48");
    expect(svgTheme.cssVars["--cs-brand"]).toContain("hsl(");
    expect(svgTheme.cssVars["--cs-hero-gradient"]).toContain("linear-gradient(");

    const graySvg = `<svg xmlns="http://www.w3.org/2000/svg"><rect fill="#111111" width="10" height="10"/></svg>`;
    const fallbackTheme = extractCollegeThemeFromLogoBytes(Buffer.from(graySvg, "utf8"), "logo.svg");
    expect(fallbackTheme.source).toBe("default");
    expect(fallbackTheme.primaryHex).toBe("#2563EB");

    const defaultTheme = buildThemeFromRgb(null, "default");
    expect(defaultTheme.source).toBe("default");
    expect(defaultTheme.primaryHex).toBe("#2563EB");
  });
});
