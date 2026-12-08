import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("globals.css defines Indigo Dye and Turmeric light & dark CSS variables", () => {
  const css = fs.readFileSync(path.join(ROOT, "app", "globals.css"), "utf8");

  const requiredTokens = [
    "--bg-app: #FAF8F3;",
    "--surface: #FFFFFF;",
    "--border: #E5E1D8;",
    "--text-main: #1B1D2A;",
    "--text-muted: #5E6070;",
    "--primary: #28307A;",
    "--on-primary: #FFFFFF;",
    "--primary-soft: #E8EAF6;",
    "--accent: #B87A0A;",
    "--accent-text: #8A5A00;",
    "--success: #25683F;",
    "--success-bg: #E4F3EA;",
    "--warning: #9A5B00;",
    "--warning-bg: #FBF1DE;",
    "--danger: #B3261E;",
    "--danger-bg: #FBE9E7;",
    "--bg-app: #12131C;",
    "--surface: #1A1C28;",
    "--border: #2B2E40;",
    "--text-main: #ECEDF5;",
    "--text-muted: #A3A6BC;",
    "--primary: #9AA5F5;",
    "--on-primary: #10132B;",
    "--primary-soft: #232850;",
    "--accent: #E3A93A;",
    "--success: #6BCB8F;",
    "--warning: #E3B25B;",
    "--danger: #F2827A;",
  ];

  for (const token of requiredTokens) {
    assert.ok(css.includes(token), `Missing required token in globals.css: ${token}`);
  }
});

test("tailwind.config.ts maps semantic colors to CSS variables (no hardcoded hex)", () => {
  const cfg = fs.readFileSync(path.join(ROOT, "tailwind.config.ts"), "utf8");
  assert.doesNotMatch(cfg, /#[0-9a-fA-F]{3,8}\b/, "tailwind.config.ts must not contain hardcoded hex values");
  assert.match(cfg, /var\(--primary\)/);
  assert.match(cfg, /var\(--bg-app\)/);
  assert.match(cfg, /var\(--surface\)/);
});

test("UI components and pages do not use legacy green (#1F5C4D) or raw Tailwind palette classes", () => {
  const legacyHexRe = /#(?:1F5C4D|17473B|E6F0EC|D8E8E1|C2DDD4|FAF9F6|E4E1DA|1C1F23|5F6670)\b/i;
  const rawTwRe = /\b(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/;

  // Files still pending Batch 5 asset/PDF migration are excluded until Batch 5 lands
  const pendingBatch5 = new Set([
    "app/layout.tsx",
    "app/design/logo/page.tsx",
    "app/(marketing)/opengraph-image.tsx",
  ]);

  const scan = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const rel = path.relative(ROOT, full).replace(/\\/g, "/");
        if (
          rel.includes("/pdf/") ||
          rel.startsWith("components/brand/") ||
          pendingBatch5.has(rel)
        ) {
          continue;
        }
        const content = fs.readFileSync(full, "utf8");
        assert.doesNotMatch(content, legacyHexRe, `${rel} must not contain legacy green/neutral hex`);
        assert.doesNotMatch(content, rawTwRe, `${rel} must not contain raw Tailwind palette class`);
      }
    }
  };

  scan(path.join(ROOT, "app"));
  scan(path.join(ROOT, "components"));
});
