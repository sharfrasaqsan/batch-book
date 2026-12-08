import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CLASS_COLOR_PALETTE,
  CLASS_COLORS_BY_ID,
  getClassColor,
} from "./class-colors.ts";

describe("Class Color Domain & Palette Helpers", () => {
  it("provides 24 distinct accessible color themes in the palette", () => {
    assert.equal(CLASS_COLOR_PALETTE.length, 24);
    for (const color of CLASS_COLOR_PALETTE) {
      assert.ok(color.id, "color must have id");
      assert.ok(color.hex.startsWith("#"), "color hex must be valid hex");
      assert.ok(color.accent.startsWith("#"), "accent must be valid hex");
      assert.ok(color.bg.startsWith("#"), "bg must be valid hex");
      assert.ok(color.text.startsWith("#"), "text must be valid hex");
      assert.ok(color.badgeBg.startsWith("#"), "badgeBg must be valid hex");
      assert.ok(color.badgeText.startsWith("#"), "badgeText must be valid hex");
    }
  });

  it("resolves default curriculum subjects to consistent standard colors", () => {
    const english = getClassColor("English");
    assert.equal(english.id, "blue");

    const maths = getClassColor("Mathematics");
    assert.equal(maths.id, "indigo");

    const science = getClassColor("Science");
    assert.equal(science.id, "emerald");

    const ict = getClassColor("ICT");
    assert.equal(ict.id, "purple");
  });

  it("prioritizes explicit color override when specified", () => {
    const customMaths = getClassColor({
      subject: "Maths",
      color: "rose",
    });
    assert.equal(customMaths.id, "rose");

    const customScience = getClassColor({
      subject: "Science",
      color: "amber",
    });
    assert.equal(customScience.id, "amber");
  });

  it("resolves class names with grade prefixes", () => {
    const g6Eng = getClassColor({ name: "Grade 06 English" });
    assert.equal(g6Eng.id, "blue");

    const g7Mat = getClassColor({ name: "Grade 07 Maths" });
    assert.equal(g7Mat.id, "indigo");

    const g6Mat = getClassColor({ name: "Grade 06 Maths" });
    assert.equal(g6Mat.id, "amber");

    const g8Sci = getClassColor({ name: "Grade 08 Science" });
    assert.equal(g8Sci.id, "lime");

    const g7Sci = getClassColor({ grade: "Grade 07", subject: "Science" });
    assert.equal(g7Sci.id, "teal");
  });

  it("deterministically falls back to hash for unknown or novel subjects", () => {
    const unknown1 = getClassColor("Robotics");
    const unknown2 = getClassColor("Robotics");
    assert.equal(unknown1.id, unknown2.id);
    assert.ok(CLASS_COLORS_BY_ID[unknown1.id]);
  });

  it("safely handles null, undefined, or empty inputs", () => {
    const c1 = getClassColor();
    assert.ok(c1);
    const c2 = getClassColor("");
    assert.ok(c2);
    const c3 = getClassColor(null as any);
    assert.ok(c3);
  });

  it("ensures all 24 palette colours are distinct, avoid semantic collision, and meet 4.5:1 contrast", () => {
    const lum = (hex: string) => {
      const c = hex.replace("#", "");
      const rgb = [0, 2, 4].map((i) => {
        const v = parseInt(c.slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const ratio = (a: string, b: string) => {
      const l1 = lum(a);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const uniqueHexes = new Set(CLASS_COLOR_PALETTE.map((c) => c.hex.toUpperCase()));
    assert.equal(uniqueHexes.size, 24, "All 24 class colours must have unique hexes");

    const semanticHexes = new Set(["#25683F", "#E4F3EA", "#9A5B00", "#FBF1DE", "#B3261E", "#FBE9E7"]);
    for (const c of CLASS_COLOR_PALETTE) {
      assert.ok(!semanticHexes.has(c.hex.toUpperCase()), `${c.id} hex collides with semantic colour`);
      assert.ok(!semanticHexes.has(c.bg.toUpperCase()), `${c.id} bg collides with semantic bg`);
      assert.ok(ratio("#FFFFFF", c.hex) >= 4.5, `${c.id} white-on-hex contrast < 4.5`);
      assert.ok(ratio(c.text, c.bg) >= 4.5, `${c.id} text-on-bg contrast < 4.5`);
      assert.ok(ratio(c.badgeText, c.badgeBg) >= 4.5, `${c.id} badgeText-on-badgeBg contrast < 4.5`);
    }
  });
});
