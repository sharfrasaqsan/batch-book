export interface ClassColorTheme {
  id: string;
  name: string;
  hex: string;          // Main brand / swatch hex
  accent: string;       // Accent / border stripe hex
  bg: string;           // Tinted container bg hex
  border: string;       // Container border hex
  text: string;         // Dark readable text hex
  badgeBg: string;      // Pill badge bg hex
  badgeText: string;    // Pill badge text hex
  badgeBorder: string;  // Pill badge border hex
}

export const CLASS_COLOR_PALETTE: ClassColorTheme[] = [
  {
    id: "blue",
    name: "Cobalt Ink",
    hex: "#2258B4",
    accent: "#2258B4",
    bg: "#EFF3FB",
    border: "#BCCDEB",
    text: "#174697",
    badgeBg: "#DEE7F7",
    badgeText: "#123D87",
    badgeBorder: "#A2BBE6",
  },
  {
    id: "indigo",
    name: "Indigo Dye",
    hex: "#28307A",
    accent: "#28307A",
    bg: "#F1F1F9",
    border: "#C2C6E5",
    text: "#232D8B",
    badgeBg: "#E1E3F4",
    badgeText: "#1D277C",
    badgeBorder: "#ABB0DE",
  },
  {
    id: "emerald",
    name: "Seafoam Jade",
    hex: "#20796A",
    accent: "#20796A",
    bg: "#F0F9F8",
    border: "#C1E7E0",
    text: "#197162",
    badgeBg: "#E0F5F1",
    badgeText: "#176E5F",
    badgeBorder: "#A8E1D7",
  },
  {
    id: "purple",
    name: "Byzantine Violet",
    hex: "#632FA7",
    accent: "#632FA7",
    bg: "#F4F0F9",
    border: "#D1C1E6",
    text: "#50218C",
    badgeBg: "#E9E1F4",
    badgeText: "#461C7D",
    badgeBorder: "#C1A9DF",
  },
  {
    id: "rose",
    name: "Mulberry Rose",
    hex: "#A92D67",
    accent: "#A92D67",
    bg: "#F9F0F4",
    border: "#E7C1D2",
    text: "#8E1F53",
    badgeBg: "#F5E0EA",
    badgeText: "#7F1A49",
    badgeBorder: "#E1A8C2",
  },
  {
    id: "amber",
    name: "Spiced Turmeric",
    hex: "#916418",
    accent: "#916418",
    bg: "#FBF6EF",
    border: "#EDDABB",
    text: "#885C11",
    badgeBg: "#F8EEDE",
    badgeText: "#855A0F",
    badgeBorder: "#E9CEA0",
  },
  {
    id: "teal",
    name: "Deep Teal",
    hex: "#1C7A7D",
    accent: "#1C7A7D",
    bg: "#EFFAFA",
    border: "#BEE8E9",
    text: "#157275",
    badgeBg: "#DFF5F6",
    badgeText: "#136F72",
    badgeBorder: "#A5E2E4",
  },
  {
    id: "orange",
    name: "Terracotta Clay",
    hex: "#B24F24",
    accent: "#B24F24",
    bg: "#FAF3EF",
    border: "#EACBBD",
    text: "#953E18",
    badgeBg: "#F6E6DF",
    badgeText: "#853614",
    badgeBorder: "#E5B7A4",
  },
  {
    id: "sky",
    name: "Cerulean",
    hex: "#1F74AD",
    accent: "#1F74AD",
    bg: "#EFF6FB",
    border: "#BBD9EC",
    text: "#156499",
    badgeBg: "#DEEDF7",
    badgeText: "#115888",
    badgeBorder: "#A1CBE8",
  },
  {
    id: "pink",
    name: "Dusty Orchid",
    hex: "#A33381",
    accent: "#A33381",
    bg: "#F9F1F6",
    border: "#E4C3DA",
    text: "#89246B",
    badgeBg: "#F4E2EE",
    badgeText: "#7A1F5F",
    badgeBorder: "#DDACCE",
  },
  {
    id: "lime",
    name: "Olive Moss",
    hex: "#62732B",
    accent: "#62732B",
    bg: "#F7F8F1",
    border: "#DBE2C6",
    text: "#5B6D22",
    badgeBg: "#EFF2E3",
    badgeText: "#596A20",
    badgeBorder: "#D0D9AF",
  },
  {
    id: "slate",
    name: "Cool Slate",
    hex: "#546283",
    accent: "#546283",
    bg: "#F3F4F7",
    border: "#CBD0DC",
    text: "#3E4D6F",
    badgeBg: "#E6E9EF",
    badgeText: "#364363",
    badgeBorder: "#B7BFD1",
  },
  {
    id: "red",
    name: "Deep Garnet",
    hex: "#AB2B4D",
    accent: "#AB2B4D",
    bg: "#FAF0F3",
    border: "#E8C0CA",
    text: "#901D3C",
    badgeBg: "#F5E0E6",
    badgeText: "#811834",
    badgeBorder: "#E2A7B7",
  },
  {
    id: "cyan",
    name: "Aegean Cyan",
    hex: "#1D7590",
    accent: "#1D7590",
    bg: "#EFF8FA",
    border: "#BDE0EA",
    text: "#166D88",
    badgeBg: "#DFF1F6",
    badgeText: "#136781",
    badgeBorder: "#A4D6E5",
  },
  {
    id: "fuchsia",
    name: "Royal Mauve",
    hex: "#9636A1",
    accent: "#9636A1",
    bg: "#F8F1F9",
    border: "#E0C4E3",
    text: "#7E2687",
    badgeBg: "#F1E2F3",
    badgeText: "#702079",
    badgeBorder: "#D7ADDC",
  },
  {
    id: "gold",
    name: "Antique Brass",
    hex: "#846D1F",
    accent: "#846D1F",
    bg: "#FAF8F0",
    border: "#E8DFBF",
    text: "#7C6518",
    badgeBg: "#F6F0E0",
    badgeText: "#755F15",
    badgeBorder: "#E3D5A6",
  },
  {
    id: "forest",
    name: "Petrol Sage",
    hex: "#317773",
    accent: "#317773",
    bg: "#F2F8F7",
    border: "#C8E0DE",
    text: "#28716C",
    badgeBg: "#E4F2F1",
    badgeText: "#246B66",
    badgeBorder: "#B2D7D5",
  },
  {
    id: "magenta",
    name: "Deep Berry",
    hex: "#A72F97",
    accent: "#A72F97",
    bg: "#F9F0F8",
    border: "#E6C1E1",
    text: "#8C217E",
    badgeBg: "#F4E1F2",
    badgeText: "#7D1C70",
    badgeBorder: "#DFA9D8",
  },
  {
    id: "bronze",
    name: "Burnished Bronze",
    hex: "#9F5E2D",
    accent: "#9F5E2D",
    bg: "#F9F4F0",
    border: "#E6D1C1",
    text: "#8C5021",
    badgeBg: "#F4E9E1",
    badgeText: "#7D461C",
    badgeBorder: "#DFC1A9",
  },
  {
    id: "navy",
    name: "Midnight Navy",
    hex: "#2742B0",
    accent: "#2742B0",
    bg: "#EFF2FA",
    border: "#BEC7E9",
    text: "#1A3293",
    badgeBg: "#DFE4F6",
    badgeText: "#152B84",
    badgeBorder: "#A5B1E4",
  },
  {
    id: "olive",
    name: "Herbaceous Olive",
    hex: "#70722C",
    accent: "#70722C",
    bg: "#F8F8F2",
    border: "#E0E1C7",
    text: "#696B24",
    badgeBg: "#F1F2E3",
    badgeText: "#626520",
    badgeBorder: "#D7D8B0",
  },
  {
    id: "plum",
    name: "Aubergine",
    hex: "#7C389F",
    accent: "#7C389F",
    bg: "#F6F1F8",
    border: "#D9C5E2",
    text: "#662886",
    badgeBg: "#EDE2F3",
    badgeText: "#5B2277",
    badgeBorder: "#CCAEDB",
  },
  {
    id: "crimson",
    name: "Burgundy Wine",
    hex: "#B02759",
    accent: "#B02759",
    bg: "#FAEFF3",
    border: "#E9BECE",
    text: "#931A47",
    badgeBg: "#F6DFE8",
    badgeText: "#84153E",
    badgeBorder: "#E4A5BC",
  },
  {
    id: "pine",
    name: "Slate Pine",
    hex: "#327681",
    accent: "#327681",
    bg: "#F2F7F8",
    border: "#C7DDE1",
    text: "#29707A",
    badgeBg: "#E3F0F2",
    badgeText: "#256A74",
    badgeBorder: "#B0D3D8",
  },
];

export const CLASS_COLORS_BY_ID: Record<string, ClassColorTheme> = Object.fromEntries(
  CLASS_COLOR_PALETTE.map((c) => [c.id, c])
);

export const DEFAULT_SUBJECT_COLORS: Record<string, string> = {
  english: "blue",
  eng: "blue",
  maths: "indigo",
  mat: "indigo",
  mathematics: "indigo",
  science: "emerald",
  sci: "emerald",
  ict: "purple",
  computer: "purple",
  it: "purple",
  tamil: "orange",
  tam: "orange",
  sinhala: "amber",
  sin: "amber",
  history: "slate",
  his: "slate",
  commerce: "teal",
  business: "teal",
  accounting: "teal",
  art: "pink",
  music: "pink",
  health: "lime",
  pe: "lime",
};

/**
 * High-contrast, diverse mapping for grade + subject combinations
 * Ensures that classes across different grades and subjects have vibrant, non-overlapping colors.
 */
export const CLASS_COMBINATION_COLORS: Record<string, string> = {
  // Grade 06
  "grade 06 english": "blue",
  "grade 6 english": "blue",
  "grade 06 maths": "amber",
  "grade 6 maths": "amber",
  "grade 06 mathematics": "amber",
  "grade 6 mathematics": "amber",
  "grade 06 science": "emerald",
  "grade 6 science": "emerald",
  "grade 06 ict": "purple",
  "grade 6 ict": "purple",

  // Grade 07
  "grade 07 english": "rose",
  "grade 7 english": "rose",
  "grade 07 maths": "indigo",
  "grade 7 maths": "indigo",
  "grade 07 mathematics": "indigo",
  "grade 7 mathematics": "indigo",
  "grade 07 science": "teal",
  "grade 7 science": "teal",
  "grade 07 ict": "pink",
  "grade 7 ict": "pink",

  // Grade 08
  "grade 08 english": "sky",
  "grade 8 english": "sky",
  "grade 08 maths": "orange",
  "grade 8 maths": "orange",
  "grade 08 mathematics": "orange",
  "grade 8 mathematics": "orange",
  "grade 08 science": "lime",
  "grade 8 science": "lime",
  "grade 08 ict": "slate",
  "grade 8 ict": "slate",

  // Grade 09
  "grade 09 english": "blue",
  "grade 9 english": "blue",
  "grade 09 maths": "amber",
  "grade 9 maths": "amber",
  "grade 09 science": "emerald",
  "grade 9 science": "emerald",
  "grade 09 ict": "purple",
  "grade 9 ict": "purple",

  // Grade 10
  "grade 10 english": "rose",
  "grade 10 maths": "indigo",
  "grade 10 science": "teal",
  "grade 10 ict": "pink",

  // Grade 11
  "grade 11 english": "sky",
  "grade 11 maths": "orange",
  "grade 11 science": "lime",
  "grade 11 ict": "slate",
};

/**
 * Deterministically hash any string into one of the palette colors.
 */
function hashStringToColor(str: string): ClassColorTheme {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % CLASS_COLOR_PALETTE.length;
  return CLASS_COLOR_PALETTE[index];
}

/**
 * Resolves the color theme for a class, subject, or identifier.
 * Priority:
 * 1. Explicit color ID if specified and recognized in CLASS_COLOR_PALETTE
 * 2. Specific grade + subject or class name combination mapping for maximum diversity
 * 3. Standard subject mapping if subject matches common curriculum subjects
 * 4. Standard subject mapping from class name
 * 5. Deterministic hash of class ID / name
 */
export function getClassColor(
  target?:
    | {
        color?: string;
        subject?: string;
        name?: string;
        className?: string;
        grade?: string;
        id?: string;
      }
    | string
    | null
): ClassColorTheme {
  if (!target) {
    return CLASS_COLOR_PALETTE[0]; // Default blue
  }

  if (typeof target === "string") {
    const trimmed = target.trim();
    if (CLASS_COLORS_BY_ID[trimmed.toLowerCase()]) {
      return CLASS_COLORS_BY_ID[trimmed.toLowerCase()];
    }
    const lower = trimmed.toLowerCase();
    if (CLASS_COMBINATION_COLORS[lower]) {
      return CLASS_COLORS_BY_ID[CLASS_COMBINATION_COLORS[lower]] || CLASS_COLOR_PALETTE[0];
    }
    for (const [subKey, colorId] of Object.entries(DEFAULT_SUBJECT_COLORS)) {
      if (lower === subKey || lower.includes(subKey)) {
        return CLASS_COLORS_BY_ID[colorId] || CLASS_COLOR_PALETTE[0];
      }
    }
    return hashStringToColor(trimmed);
  }

  // Object passed
  // 1. Explicit color ID
  if (target.color && CLASS_COLORS_BY_ID[target.color.toLowerCase()]) {
    return CLASS_COLORS_BY_ID[target.color.toLowerCase()];
  }

  // 2. Specific class name or grade + subject combination
  const nameStr = (target.name || target.className || "").toLowerCase().trim();
  if (nameStr && CLASS_COMBINATION_COLORS[nameStr]) {
    return CLASS_COLORS_BY_ID[CLASS_COMBINATION_COLORS[nameStr]] || CLASS_COLOR_PALETTE[0];
  }

  if (target.grade && target.subject) {
    const comboStr = `${target.grade} ${target.subject}`.toLowerCase().trim();
    if (CLASS_COMBINATION_COLORS[comboStr]) {
      return CLASS_COLORS_BY_ID[CLASS_COMBINATION_COLORS[comboStr]] || CLASS_COLOR_PALETTE[0];
    }
  }

  // 3. Fallback to standard subject mapping
  if (target.subject) {
    const subLower = target.subject.toLowerCase().trim();
    for (const [subKey, colorId] of Object.entries(DEFAULT_SUBJECT_COLORS)) {
      if (subLower === subKey || subLower.includes(subKey)) {
        return CLASS_COLORS_BY_ID[colorId] || CLASS_COLOR_PALETTE[0];
      }
    }
  }

  // 4. Fallback to subject mapping from class name
  if (nameStr) {
    for (const [subKey, colorId] of Object.entries(DEFAULT_SUBJECT_COLORS)) {
      if (nameStr.includes(subKey)) {
        return CLASS_COLORS_BY_ID[colorId] || CLASS_COLOR_PALETTE[0];
      }
    }
    return hashStringToColor(nameStr);
  }

  if (target.id) {
    return hashStringToColor(target.id);
  }

  return CLASS_COLOR_PALETTE[0];
}

/**
 * Returns the set of color IDs currently used by the given classes.
 */
export function getUsedClassColors(
  classes: Array<{ color?: string; grade?: string; subject?: string; name?: string; id?: string }>,
  excludeClassId?: string
): Set<string> {
  const used = new Set<string>();
  for (const c of classes) {
    if (excludeClassId && c.id === excludeClassId) continue;
    const cId = c.color || getClassColor(c).id;
    if (cId) used.add(cId.toLowerCase());
  }
  return used;
}

/**
 * Automatically selects a non-repeating color for a new or updated class.
 *
 * Algorithm:
 * 1. Checks what colors are already used by existing classes.
 * 2. If a preferred grade and subject (or name) is provided:
 *    - Looks up the natural combination or subject color.
 *    - If that preferred color is NOT yet used, returns it.
 * 3. Otherwise, finds the first unused color from CLASS_COLOR_PALETTE.
 * 4. If all palette colors are used (e.g. >12 classes), selects the least frequently used color.
 */
export function getAvailableClassColor(
  existingClasses: Array<{ color?: string; grade?: string; subject?: string; name?: string; id?: string }>,
  preferred?: { grade?: string; subject?: string; name?: string; excludeClassId?: string }
): string {
  const usedColors = getUsedClassColors(existingClasses, preferred?.excludeClassId);

  // 1. If preferred combination has a color that is not yet used, use it!
  if (preferred?.grade || preferred?.subject || preferred?.name) {
    const preferredTheme = getClassColor({
      grade: preferred.grade,
      subject: preferred.subject,
      name: preferred.name,
    });
    if (preferredTheme?.id && !usedColors.has(preferredTheme.id.toLowerCase())) {
      return preferredTheme.id;
    }
  }

  // 2. Find the first color in CLASS_COLOR_PALETTE that is not yet used
  const unused = CLASS_COLOR_PALETTE.find((c) => !usedColors.has(c.id.toLowerCase()));
  if (unused) {
    return unused.id;
  }

  // 3. Fallback if palette exhausted (> 12 classes): pick least frequently used
  const counts: Record<string, number> = {};
  for (const c of CLASS_COLOR_PALETTE) counts[c.id.toLowerCase()] = 0;
  for (const c of existingClasses) {
    if (preferred?.excludeClassId && c.id === preferred.excludeClassId) continue;
    const cId = (c.color || getClassColor(c).id).toLowerCase();
    if (counts[cId] !== undefined) {
      counts[cId]++;
    }
  }

  const sorted = [...CLASS_COLOR_PALETTE].sort(
    (a, b) => counts[a.id.toLowerCase()] - counts[b.id.toLowerCase()]
  );
  return sorted[0]?.id || "blue";
}
