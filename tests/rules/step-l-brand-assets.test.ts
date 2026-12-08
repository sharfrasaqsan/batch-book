import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  // PNG signature (8 bytes) + IHDR length (4) + "IHDR" (4) + width (4 BE) + height (4 BE)
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${filePath} must be valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("manifests exist, use #28307A theme_color and #FAF8F3 background_color, and all declared icons exist with matching sizes", () => {
  for (const manifestRel of ["public/manifest.webmanifest", "public/admin-manifest.webmanifest"]) {
    const manifestPath = path.join(ROOT, manifestRel);
    assert.ok(fs.existsSync(manifestPath), `${manifestRel} must exist`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    assert.equal(manifest.theme_color, "#28307A", `${manifestRel} theme_color must be #28307A`);
    assert.equal(manifest.background_color, "#FAF8F3", `${manifestRel} background_color must be #FAF8F3`);
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

    let hasMaskable = false;
    for (const icon of manifest.icons) {
      const iconRel = icon.src.replace(/^\//, "");
      const iconPath = path.join(ROOT, "public", iconRel);
      assert.ok(fs.existsSync(iconPath), `Declared icon ${icon.src} must exist`);
      const [w, h] = String(icon.sizes).split("x").map(Number);
      const dims = readPngDimensions(iconPath);
      assert.equal(dims.width, w, `${icon.src} width must match ${w}`);
      assert.equal(dims.height, h, `${icon.src} height must match ${h}`);
      if (icon.purpose === "maskable") hasMaskable = true;
    }
    assert.ok(hasMaskable, `${manifestRel} must include a maskable icon`);
  }
});

test("maskable 512 icon keeps mark inside the central 80% safe zone", () => {
  // scripts/generate-brand-assets.mjs renders the 64x64 SVG (whose outer rect is 10..54 = 68.75%)
  // with paddingRatio = 0.12 (inner SVG = 76% of 512 = 389px -> mark outer rect = 267px = 52% of 512),
  // well inside the 80% safe zone (409.6px). Verify both the generator config and PNG dimensions.
  const maskablePath = path.join(ROOT, "public", "icons", "icon-maskable-512.png");
  const dims = readPngDimensions(maskablePath);
  assert.equal(dims.width, 512);
  assert.equal(dims.height, 512);

  const script = fs.readFileSync(path.join(ROOT, "scripts", "generate-brand-assets.mjs"), "utf8");
  assert.match(script, /paddingRatio:\s*0\.12[\s\S]*icon-maskable-512\.png/);
});

test("all brand and icon assets are <= 20 KB", () => {
  const MAX_BYTES = 20 * 1024;
  const assetPaths = [
    "public/brand/logo-mark.svg",
    "public/brand/logo-mark-mono.svg",
    "public/brand/logo-mark-white.svg",
    "public/brand/logo-mark-email.png",
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
    "public/icons/icon-maskable-512.png",
    "app/icon.svg",
    "app/apple-icon.png",
    "app/favicon.ico",
  ];
  for (const rel of assetPaths) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `${rel} must exist`);
    const size = fs.statSync(full).size;
    assert.ok(size <= MAX_BYTES, `${rel} is ${size} bytes (must be <= ${MAX_BYTES})`);
  }
});

test("/design/logo returns 404 in production and brand imports resolve", () => {
  const previewPage = fs.readFileSync(path.join(ROOT, "app", "design", "logo", "page.tsx"), "utf8");
  assert.match(previewPage, /process\.env\.NODE_ENV\s*===\s*["']production["']/);
  assert.match(previewPage, /notFound\(\)/);

  const expectedConsumers = [
    "components/marketing/MarketingHeader.tsx",
    "components/marketing/MarketingFooter.tsx",
    "components/layout/PlatformShell.tsx",
    "components/layout/OwnerShell.tsx",
    "components/layout/TeacherShell.tsx",
    "app/login/page.tsx",
    "app/reset-password/page.tsx",
    "app/choose-college/page.tsx",
  ];
  for (const rel of expectedConsumers) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.match(content, /from\s+["']@\/components\/brand\/Logo["']/, `${rel} must import Logo`);
  }

  const receipt = fs.readFileSync(path.join(ROOT, "lib", "pdf", "platform-receipt.tsx"), "utf8");
  assert.match(receipt, /from\s+["']@\/components\/brand\/LogoPdf["']/);
});
