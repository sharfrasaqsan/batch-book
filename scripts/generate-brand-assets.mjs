import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BRAND_SVG_PATH = path.join(ROOT, "public", "brand", "logo-mark.svg");
const svgMarkup = fs.readFileSync(BRAND_SVG_PATH, "utf8");

/**
 * Pack PNG buffers into a standard Windows .ico container (PNG-in-ICO,
 * supported by all modern browsers and Windows).
 */
function buildIcoFromPngs(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (icon)
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, buffer } of entries) {
    const dir = Buffer.alloc(16);
    dir.writeUInt8(size >= 256 ? 0 : size, 0); // width
    dir.writeUInt8(size >= 256 ? 0 : size, 1); // height
    dir.writeUInt8(0, 2); // color palette
    dir.writeUInt8(0, 3); // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(buffer.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.buffer)]);
}

async function renderSvgToPng(page, { size, background, paddingRatio = 0 }) {
  const innerSize = Math.round(size * (1 - paddingRatio * 2));
  await page.setViewportSize({ width: size, height: size });
  const bgCss = background ?? "transparent";
  await page.setContent(`<!doctype html>
<html>
  <head>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        width: ${size}px;
        height: ${size}px;
        background: ${bgCss};
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      svg {
        width: ${innerSize}px;
        height: ${innerSize}px;
        display: block;
      }
    </style>
  </head>
  <body>${svgMarkup}</body>
</html>`);
  return await page.screenshot({
    type: "png",
    omitBackground: background === null,
  });
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });

    // 1. Multi-size favicon.ico (16, 32, 48)
    const icoEntries = [];
    for (const size of [16, 32, 48]) {
      const buffer = await renderSvgToPng(page, { size, background: null, paddingRatio: 0 });
      icoEntries.push({ size, buffer });
    }
    const icoBuffer = buildIcoFromPngs(icoEntries);
    fs.writeFileSync(path.join(ROOT, "app", "favicon.ico"), icoBuffer);

    // 2. Apple touch icon (180x180 on solid #FAF8F3)
    const applePng = await renderSvgToPng(page, {
      size: 180,
      background: "#FAF8F3",
      paddingRatio: 0.1,
    });
    fs.writeFileSync(path.join(ROOT, "app", "apple-icon.png"), applePng);

    // 3. PWA icons (192, 512, and maskable 512 with 80% safe-zone padding)
    fs.mkdirSync(path.join(ROOT, "public", "icons"), { recursive: true });
    const icon192 = await renderSvgToPng(page, {
      size: 192,
      background: "#FAF8F3",
      paddingRatio: 0.08,
    });
    fs.writeFileSync(path.join(ROOT, "public", "icons", "icon-192.png"), icon192);

    const icon512 = await renderSvgToPng(page, {
      size: 512,
      background: "#FAF8F3",
      paddingRatio: 0.08,
    });
    fs.writeFileSync(path.join(ROOT, "public", "icons", "icon-512.png"), icon512);

    // Maskable 512: central 80% safe zone = 409.6px; 12% padding -> 76% inner SVG -> mark is ~52% of canvas
    const iconMaskable512 = await renderSvgToPng(page, {
      size: 512,
      background: "#FAF8F3",
      paddingRatio: 0.12,
    });
    fs.writeFileSync(path.join(ROOT, "public", "icons", "icon-maskable-512.png"), iconMaskable512);

    // 4. Transactional email 2x PNG (64x64 for 32x32 CSS display)
    const emailPng = await renderSvgToPng(page, {
      size: 64,
      background: null,
      paddingRatio: 0,
    });
    fs.writeFileSync(path.join(ROOT, "public", "brand", "logo-mark-email.png"), emailPng);

    const generated = [
      "app/favicon.ico",
      "app/apple-icon.png",
      "public/icons/icon-192.png",
      "public/icons/icon-512.png",
      "public/icons/icon-maskable-512.png",
      "public/brand/logo-mark-email.png",
    ];
    for (const rel of generated) {
      const bytes = fs.statSync(path.join(ROOT, rel)).size;
      console.log(`Generated ${rel} (${bytes} bytes)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
