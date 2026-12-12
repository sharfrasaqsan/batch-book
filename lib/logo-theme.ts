import zlib from "node:zlib";

export interface CollegeThemePalette {
  source: "logo" | "default";
  primaryHex: string;
  cssVars: Record<string, string>;
}

const DEFAULT_PRIMARY_RGB: [number, number, number] = [37, 99, 235]; // #2563EB

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h /= 6;

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function isChromatic(r: number, g: number, b: number): boolean {
  const { s, l } = rgbToHsl(r, g, b);
  // Ignore near-white, near-black, and neutral grays
  return s >= 18 && l >= 12 && l <= 88;
}

/**
 * Builds a complete, accessible, vibrant CSS variable map from a primary RGB color.
 */
export function buildThemeFromRgb(
  rgb: [number, number, number] | null,
  source: "logo" | "default" = rgb ? "logo" : "default"
): CollegeThemePalette {
  const [r, g, b] = rgb ?? DEFAULT_PRIMARY_RGB;
  const { h, s } = rgbToHsl(r, g, b);

  // If the color has very low saturation (gray), fall back to default
  if (s < 15) {
    return buildThemeFromRgb(DEFAULT_PRIMARY_RGB, "default");
  }

  const sat = clamp(s, 62, 86);
  const h2 = (h + 36) % 360; // Analogous secondary accent
  const h3 = (h + 150) % 360; // Cool complementary accent
  const h4 = (h + 210) % 360; // Warm accent
  const h5 = (h + 318) % 360; // Energetic accent

  const cssVars: Record<string, string> = {
    "--cs-brand": `hsl(${h}, ${sat}%, 42%)`,
    "--cs-brand-hover": `hsl(${h}, ${clamp(sat + 4, 65, 90)}%, 34%)`,
    "--cs-violet": `hsl(${h2}, 62%, 46%)`,
    "--cs-teal": `hsl(${h3}, 58%, 38%)`,
    "--cs-amber": `hsl(${h4}, 68%, 44%)`,
    "--cs-rose": `hsl(${h5}, 64%, 46%)`,
    "--cs-hero-gradient": `linear-gradient(160deg, hsl(${h}, ${clamp(sat, 44, 72)}%, 17%) 0%, hsl(${h}, ${clamp(sat, 48, 76)}%, 26%) 100%)`,
    "--cs-header-gradient": `linear-gradient(160deg, hsl(${h}, ${clamp(sat, 44, 70)}%, 16%) 0%, hsl(${h}, ${clamp(sat, 48, 74)}%, 24%) 100%)`,
    "--cs-cta-gradient": `linear-gradient(160deg, hsl(${h}, ${clamp(sat, 44, 70)}%, 18%) 0%, hsl(${h}, ${clamp(sat, 48, 74)}%, 27%) 100%)`,
    "--cs-avatar-gradient": `linear-gradient(135deg, hsl(${h}, ${clamp(sat, 48, 74)}%, 24%) 0%, hsl(${h}, ${clamp(sat, 50, 76)}%, 36%) 100%)`,
  };

  return {
    source,
    primaryHex: rgbToHex(r, g, b),
    cssVars,
  };
}

/**
 * Extracts dominant chromatic color from an SVG string.
 */
export function extractDominantColorFromSvg(svgText: string): [number, number, number] | null {
  const counts = new Map<string, { rgb: [number, number, number]; count: number }>();

  const addColor = (rgb: [number, number, number] | null) => {
    if (!rgb || !isChromatic(rgb[0], rgb[1], rgb[2])) return;
    // Bucket to reduce near-identical shades
    const key = `${Math.round(rgb[0] / 16)}-${Math.round(rgb[1] / 16)}-${Math.round(rgb[2] / 16)}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { rgb, count: 1 });
    }
  };

  const hexMatches = svgText.matchAll(/#[0-9a-fA-F]{3,6}\b/g);
  for (const m of hexMatches) {
    addColor(hexToRgb(m[0]));
  }

  const rgbMatches = svgText.matchAll(/rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi);
  for (const m of rgbMatches) {
    addColor([Number(m[1]), Number(m[2]), Number(m[3])]);
  }

  let best: { rgb: [number, number, number]; score: number } | null = null;
  for (const entry of counts.values()) {
    const { s } = rgbToHsl(entry.rgb[0], entry.rgb[1], entry.rgb[2]);
    const score = entry.count * (1 + s / 100);
    if (!best || score > best.score) {
      best = { rgb: entry.rgb, score };
    }
  }

  return best ? best.rgb : null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Extracts dominant chromatic color from a standard 8-bit PNG buffer (RGB, RGBA, or Palette).
 */
export function extractDominantColorFromPng(buf: Buffer): [number, number, number] | null {
  try {
    const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG)) return null;

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    let palette: Buffer | null = null;
    const idatChunks: Buffer[] = [];

    while (offset + 12 <= buf.length) {
      const length = buf.readUInt32BE(offset);
      const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd > buf.length) break;

      if (type === "IHDR" && length >= 13) {
        width = buf.readUInt32BE(dataStart);
        height = buf.readUInt32BE(dataStart + 4);
        bitDepth = buf[dataStart + 8];
        colorType = buf[dataStart + 9];
      } else if (type === "PLTE") {
        palette = buf.subarray(dataStart, dataEnd);
      } else if (type === "IDAT") {
        idatChunks.push(buf.subarray(dataStart, dataEnd));
      } else if (type === "IEND") {
        break;
      }
      offset = dataEnd + 4;
    }

    if (!width || !height || bitDepth !== 8 || idatChunks.length === 0) return null;
    if (width > 2048 || height > 2048) return null;

    // Color types: 2 (RGB), 3 (Indexed), 6 (RGBA)
    const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : 0;
    if (!bpp) return null;

    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const stride = width * bpp;
    if (raw.length < height * (stride + 1)) return null;

    const prevLine = Buffer.alloc(stride);
    const currLine = Buffer.alloc(stride);
    const stepY = Math.max(1, Math.floor(height / 48));
    const stepX = Math.max(1, Math.floor(width / 48));

    const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>();

    for (let y = 0; y < height; y++) {
      const rowOffset = y * (stride + 1);
      const filter = raw[rowOffset];
      for (let x = 0; x < stride; x++) {
        const val = raw[rowOffset + 1 + x];
        const a = x >= bpp ? currLine[x - bpp] : 0;
        const b = prevLine[x];
        const c = x >= bpp ? prevLine[x - bpp] : 0;

        let recon = val;
        if (filter === 1) recon = (val + a) & 0xff;
        else if (filter === 2) recon = (val + b) & 0xff;
        else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
        else if (filter === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
        currLine[x] = recon;
      }

      if (y % stepY === 0) {
        for (let px = 0; px < width; px += stepX) {
          let r = 0;
          let g = 0;
          let b = 0;
          if (colorType === 3 && palette) {
            const idx = currLine[px] * 3;
            if (idx + 2 >= palette.length) continue;
            r = palette[idx];
            g = palette[idx + 1];
            b = palette[idx + 2];
          } else {
            const idx = px * bpp;
            if (bpp === 4 && currLine[idx + 3] < 128) continue;
            r = currLine[idx];
            g = currLine[idx + 1];
            b = currLine[idx + 2];
          }

          if (!isChromatic(r, g, b)) continue;
          const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
          const bucket = buckets.get(key);
          if (bucket) {
            bucket.rSum += r;
            bucket.gSum += g;
            bucket.bSum += b;
            bucket.count += 1;
          } else {
            buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
          }
        }
      }

      currLine.copy(prevLine);
    }

    let best: { rgb: [number, number, number]; score: number } | null = null;
    for (const bucket of buckets.values()) {
      const r = Math.round(bucket.rSum / bucket.count);
      const g = Math.round(bucket.gSum / bucket.count);
      const b = Math.round(bucket.bSum / bucket.count);
      const { s } = rgbToHsl(r, g, b);
      const score = bucket.count * (1 + s / 80);
      if (!best || score > best.score) {
        best = { rgb: [r, g, b], score };
      }
    }

    return best ? best.rgb : null;
  } catch {
    return null;
  }
}

export function extractCollegeThemeFromLogoBytes(
  bytes: Buffer,
  filePathOrMime: string
): CollegeThemePalette {
  const lower = filePathOrMime.toLowerCase();
  let rgb: [number, number, number] | null = null;

  if (lower.endsWith(".svg") || lower.includes("svg")) {
    rgb = extractDominantColorFromSvg(bytes.toString("utf8"));
  } else if (lower.endsWith(".png") || lower.includes("png")) {
    rgb = extractDominantColorFromPng(bytes);
  }

  return buildThemeFromRgb(rgb, rgb ? "logo" : "default");
}
