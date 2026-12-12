import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();

describe("Step P0 Public Design System", () => {
  it("keeps public-only fonts (IBM_Plex_Mono, Noto_Sans_Sinhala, Noto_Sans_Tamil) out of root app/layout.tsx", () => {
    const rootLayout = fs.readFileSync(path.join(ROOT, "app", "layout.tsx"), "utf8");
    assert.doesNotMatch(rootLayout, /IBM_Plex_Mono/);
    assert.doesNotMatch(rootLayout, /Noto_Sans_Sinhala/);
    assert.doesNotMatch(rootLayout, /Noto_Sans_Tamil/);

    const publicFonts = fs.readFileSync(path.join(ROOT, "lib", "public-fonts.ts"), "utf8");
    assert.match(publicFonts, /axes:\s*\["opsz"\]/);
    assert.match(publicFonts, /IBM_Plex_Mono/);
    assert.match(publicFonts, /Noto_Sans_Sinhala/);
    assert.match(publicFonts, /Noto_Sans_Tamil/);
  });

  it("applies publicFontClassName and public-system only in marketing, college public site, and /design/public", () => {
    const marketingLayout = fs.readFileSync(
      path.join(ROOT, "app", "(marketing)", "layout.tsx"),
      "utf8"
    );
    const collegeLayout = fs.readFileSync(
      path.join(ROOT, "app", "c", "[slug]", "layout.tsx"),
      "utf8"
    );
    assert.match(marketingLayout, /publicFontClassName/);
    assert.match(marketingLayout, /public-system/);
    assert.match(collegeLayout, /publicFontClassName/);
    assert.match(collegeLayout, /public-system/);
  });

  it("forbids gradients, glassmorphism, shadows, and icons-in-circles in components/public-ui and /design/public", () => {
    const publicUiDir = path.join(ROOT, "components", "public-ui");
    const files = fs
      .readdirSync(publicUiDir)
      .map((f) => path.join(publicUiDir, f))
      .concat(path.join(ROOT, "app", "design", "public", "page.tsx"));

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      assert.doesNotMatch(content, /\bshadow-/, `${file} must not use drop shadows`);
      assert.doesNotMatch(content, /backdrop-blur/, `${file} must not use glassmorphism`);
      assert.doesNotMatch(content, /bg-gradient/, `${file} must not use gradient backgrounds`);
      assert.doesNotMatch(content, /rounded-full/, `${file} must not use circular badges/icons`);
    }
  });

  it("gates /design/public to 404 in production", () => {
    const page = fs.readFileSync(path.join(ROOT, "app", "design", "public", "page.tsx"), "utf8");
    assert.match(page, /process\.env\.NODE_ENV\s*===\s*"production"/);
    assert.match(page, /notFound\(\)/);
  });
});
