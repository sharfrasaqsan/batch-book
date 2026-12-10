import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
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

test("maskable 512 icon and apple-touch-icon have exact required pixel sizes", () => {
  const maskableDims = readPngDimensions(path.join(ROOT, "public", "maskable-512.png"));
  assert.equal(maskableDims.width, 512);
  assert.equal(maskableDims.height, 512);

  const appleDims = readPngDimensions(path.join(ROOT, "public", "apple-touch-icon.png"));
  assert.equal(appleDims.width, 180);
  assert.equal(appleDims.height, 180);

  const emailDims = readPngDimensions(path.join(ROOT, "public", "brand", "logo-lockup-email.png"));
  assert.equal(emailDims.width, 548);
  assert.equal(emailDims.height, 128);
});

test("all BatchBook brand and icon assets exist, <= 20 KB, and old assets are removed", () => {
  const MAX_BYTES = 20 * 1024;
  const assetPaths = [
    "public/brand/logo-mark.svg",
    "public/brand/logo-mark-dark.svg",
    "public/brand/logo-mark-small.svg",
    "public/brand/logo-mark-bare.svg",
    "public/brand/logo-mark-mono.svg",
    "public/brand/logo-lockup.svg",
    "public/brand/logo-lockup-dark.svg",
    "public/brand/icon-maskable.svg",
    "public/brand/logo-lockup-email.png",
    "public/icon-192.png",
    "public/icon-512.png",
    "public/maskable-512.png",
    "public/apple-touch-icon.png",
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

  for (const oldRel of [
    "public/icons",
    "public/brand/logo-mark-white.svg",
    "public/brand/logo-mark-email.png",
  ]) {
    assert.ok(!fs.existsSync(path.join(ROOT, oldRel)), `Old asset ${oldRel} must be removed`);
  }
});

test("no old product name (Tutorial College Manager) remains in user-visible files", () => {
  const scanDirs = ["app", "components", "content", "public"];
  const scan = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full);
      } else if (/\.(ts|tsx|webmanifest|js)$/.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        assert.doesNotMatch(
          text,
          /Tutorial College Manager/,
          `${path.relative(ROOT, full)} must not contain old product name`
        );
      }
    }
  };
  for (const d of scanDirs) {
    scan(path.join(ROOT, d));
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
