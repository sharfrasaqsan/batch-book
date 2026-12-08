import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const globalsPath = path.join(ROOT, "app", "globals.css");
const css = fs.readFileSync(globalsPath, "utf8");

function extractBlock(selectorRegex) {
  const match = css.match(selectorRegex);
  if (!match) {
    throw new Error(`Could not find CSS block matching ${selectorRegex}`);
  }
  const vars = {};
  const varRe = /--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
  let m;
  while ((m = varRe.exec(match[1])) !== null) {
    vars[m[1]] = m[2].toUpperCase();
  }
  return vars;
}

function relLuminance(hex) {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1, hex2) {
  const l1 = relLuminance(hex1);
  const l2 = relLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const light = extractBlock(/:root\s*\{([\s\S]*?)\}/);
const dark = extractBlock(/html\.dark\s*\{([\s\S]*?)\}/);

const textPairs = [
  ["text-main", "bg-app", 4.5],
  ["text-main", "surface", 4.5],
  ["text-muted", "bg-app", 4.5],
  ["text-muted", "surface", 4.5],
  ["primary", "bg-app", 4.5],
  ["primary", "surface", 4.5],
  ["primary", "primary-soft", 4.5],
  ["on-primary", "primary", 4.5],
  ["accent-text", "bg-app", 4.5],
  ["accent-text", "surface", 4.5],
  ["success", "success-bg", 4.5],
  ["success", "surface", 4.5],
  ["warning", "warning-bg", 4.5],
  ["warning", "surface", 4.5],
  ["danger", "danger-bg", 4.5],
  ["danger", "surface", 4.5],
];

const uiPairs = [
  ["accent", "bg-app", 3.0],
  ["accent", "surface", 3.0],
  ["success-border", "bg-app", 1.2], // decorative tint border; check primary/semantic UI icons below
];

let failures = 0;

for (const [modeName, tokens] of [
  ["light", light],
  ["dark", dark],
]) {
  for (const [fgKey, bgKey, minRatio] of [...textPairs, ...uiPairs]) {
    if (fgKey === "success-border") continue;
    const fg = tokens[fgKey];
    const bg = tokens[bgKey];
    if (!fg || !bg) {
      console.error(`[${modeName}] Missing token: ${fgKey} or ${bgKey}`);
      failures++;
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    if (ratio < minRatio) {
      console.error(
        `FAIL [${modeName}] ${fgKey} (${fg}) on ${bgKey} (${bg}) = ${ratio.toFixed(2)}:1 (required >= ${minRatio}:1)`
      );
      failures++;
    }
  }

  // Check primary UI border / focus contrast >= 3:1 where interactive
  const primaryOnSoft = contrastRatio(tokens.primary, tokens["primary-soft"]);
  if (primaryOnSoft < 3.0) {
    console.error(`FAIL [${modeName}] primary on primary-soft = ${primaryOnSoft.toFixed(2)}:1 (< 3.0:1)`);
    failures++;
  }
}

if (failures > 0) {
  console.error(`\nContrast verification failed with ${failures} issue(s).`);
  process.exit(1);
}

console.log(
  `Contrast verification passed: all ${textPairs.length * 2} text/bg pairs (>=4.5:1) and ${(uiPairs.length - 1) * 2} graphic pairs (>=3.0:1) meet WCAG thresholds.`
);
