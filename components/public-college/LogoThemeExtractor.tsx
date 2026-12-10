"use client";

import { useEffect } from "react";

function rgbToHueSat(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: Math.round((h / 6) * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function LogoThemeExtractor({
  logoUrl,
  enabled,
}: {
  logoUrl: string | null;
  enabled: boolean;
}) {
  useEffect(() => {
    if (!enabled || !logoUrl) return;
    let cancelled = false;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);

        const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const { s, l } = rgbToHueSat(r, g, b);
          if (s < 18 || l < 12 || l > 88) continue;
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

        let best: { r: number; g: number; b: number; score: number } | null = null;
        for (const bucket of buckets.values()) {
          const r = Math.round(bucket.rSum / bucket.count);
          const g = Math.round(bucket.gSum / bucket.count);
          const b = Math.round(bucket.bSum / bucket.count);
          const { s } = rgbToHueSat(r, g, b);
          const score = bucket.count * (1 + s / 80);
          if (!best || score > best.score) {
            best = { r, g, b, score };
          }
        }

        if (!best) return;
        const { h, s } = rgbToHueSat(best.r, best.g, best.b);
        if (s < 15) return;

        const sat = Math.max(62, Math.min(86, s));
        const h2 = (h + 36) % 360;
        const h3 = (h + 150) % 360;
        const h4 = (h + 210) % 360;
        const h5 = (h + 318) % 360;

        const el = document.querySelector(".college-site-theme") as HTMLElement | null;
        if (!el) return;
        el.style.setProperty("--cs-brand", `hsl(${h}, ${sat}%, 48%)`);
        el.style.setProperty("--cs-brand-hover", `hsl(${h}, ${Math.min(90, sat + 4)}%, 40%)`);
        el.style.setProperty("--cs-violet", `hsl(${h2}, 72%, 54%)`);
        el.style.setProperty("--cs-teal", `hsl(${h3}, 68%, 42%)`);
        el.style.setProperty("--cs-amber", `hsl(${h4}, 76%, 48%)`);
        el.style.setProperty("--cs-rose", `hsl(${h5}, 74%, 54%)`);
        el.style.setProperty(
          "--cs-hero-gradient",
          `linear-gradient(135deg, hsl(${h}, ${sat}%, 26%) 0%, hsl(${h}, ${sat}%, 44%) 52%, hsl(${h2}, 74%, 48%) 100%)`
        );
        el.style.setProperty(
          "--cs-header-gradient",
          `linear-gradient(120deg, hsl(${h}, 58%, 18%) 0%, hsl(${h}, ${sat}%, 38%) 55%, hsl(${h2}, 72%, 44%) 100%)`
        );
        el.style.setProperty(
          "--cs-cta-gradient",
          `linear-gradient(135deg, hsl(${h3}, 68%, 30%) 0%, hsl(${h}, ${sat}%, 44%) 55%, hsl(${h2}, 74%, 48%) 100%)`
        );
        el.style.setProperty(
          "--cs-avatar-gradient",
          `linear-gradient(135deg, hsl(${h}, ${sat}%, 45%) 0%, hsl(${h2}, 74%, 50%) 100%)`
        );
      } catch {
        // Ignore CORS canvas taint if remote image blocks pixel read
      }
    };
    img.src = logoUrl;

    return () => {
      cancelled = true;
    };
  }, [logoUrl, enabled]);

  return null;
}
