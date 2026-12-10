import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const LOCKUP_SVG_PATH = path.join(ROOT, "public", "brand", "logo-lockup.svg");
const EMAIL_LOCKUP_OUT = path.join(ROOT, "public", "brand", "logo-lockup-email.png");

async function main() {
  const svg = fs.readFileSync(LOCKUP_SVG_PATH, "utf8");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 548, height: 128 },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;display:flex;align-items:center;justify-content:center;width:548px;height:128px;">${svg.replace(
        'width="274" height="64"',
        'width="548" height="128"'
      )}</body></html>`,
      { waitUntil: "load" }
    );
    await page.screenshot({
      path: EMAIL_LOCKUP_OUT,
      omitBackground: true,
    });
    const size = fs.statSync(EMAIL_LOCKUP_OUT).size;
    console.log(`Generated ${EMAIL_LOCKUP_OUT} (${size} bytes, 548x128 @2x)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
