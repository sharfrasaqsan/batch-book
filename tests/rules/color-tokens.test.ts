import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const OLD_GREEN_HEXES = [
  "#1F5C4D",
  "#17473B",
  "#17463A",
  "#164237",
  "#164439",
  "#E6F0EC",
  "#D8E8E1",
  "#C2DDD4",
  "#4EA892",
  "#34D399",
  "#162E26",
  "#1D3D33",
];

const RAW_PALETTE_REGEX =
  /\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|outline|accent|caret|decoration)-(?:emerald|green|teal|slate|gray|zinc|neutral|stone|red|rose|amber|yellow|orange|blue|indigo|sky|cyan|violet|purple|pink)-\d{2,3}\b/;

const HEX_REGEX = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;

// Files that legitimately define raw hex colours (tokens, PDFs, email HTML, OG image, class palette)
const ALLOW_HEX_FILES = new Set([
  "app/globals.css",
  "app/(marketing)/opengraph-image.tsx",
  "components/brand/LogoPdf.tsx",
  "lib/class-colors.ts",
  "lib/email.ts",
  "lib/pdf/platform-receipt.tsx",
]);

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function isPdfRoute(relPath: string): boolean {
  return (
    relPath.startsWith("app/api/") &&
    (relPath.includes("/pdf/") || relPath.includes("-pdf/"))
  );
}

test("no old green brand hexes (#1F5C4D and tints) remain in app, components, or lib", () => {
  const files = [
    ...walkFiles(path.join(ROOT, "app"), [".ts", ".tsx", ".css"]),
    ...walkFiles(path.join(ROOT, "components"), [".ts", ".tsx"]),
    ...walkFiles(path.join(ROOT, "lib"), [".ts", ".tsx"]),
  ];

  const violations: string[] = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    if (rel.endsWith(".test.ts") || rel.endsWith(".test.tsx")) continue;
    const content = fs.readFileSync(file, "utf8");
    for (const hex of OLD_GREEN_HEXES) {
      if (content.toUpperCase().includes(hex.toUpperCase())) {
        violations.push(`${rel}: contains ${hex}`);
      }
    }
  }

  assert.equal(
    violations.length,
    0,
    `Old green brand hexes found:\n${violations.slice(0, 20).join("\n")}`
  );
});

test("no hardcoded hexes or raw Tailwind palette classes in UI components or pages", () => {
  const files = [
    ...walkFiles(path.join(ROOT, "app"), [".ts", ".tsx"]),
    ...walkFiles(path.join(ROOT, "components"), [".ts", ".tsx"]),
  ];

  const hexViolations: string[] = [];
  const paletteViolations: string[] = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    if (rel.endsWith(".test.ts") || rel.endsWith(".test.tsx")) continue;
    if (ALLOW_HEX_FILES.has(rel) || isPdfRoute(rel)) continue;

    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (HEX_REGEX.test(line)) {
        hexViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
      }
      if (RAW_PALETTE_REGEX.test(line)) {
        paletteViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
      }
    });
  }

  assert.equal(
    paletteViolations.length,
    0,
    `Raw Tailwind palette classes found:\n${paletteViolations.slice(0, 20).join("\n")}`
  );
  assert.equal(
    hexViolations.length,
    0,
    `Hardcoded hex colours found:\n${hexViolations.slice(0, 20).join("\n")}`
  );
});
