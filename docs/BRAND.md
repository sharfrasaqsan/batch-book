# Brand Guidelines — Ledger Tick

## 1. Logo Mark
The brand mark (**Ledger Tick**) is an editorial, flat geometric emblem: an outlined rounded square containing two horizontal ledger lines and a check mark in place of a third line. It communicates accurate records, structured timetables, and completed financial settlement.

Available SVG master files in `public/brand/`:
- `logo-mark.svg` — Full-colour mark (primary use on light surfaces)
- `logo-mark-mono.svg` — Single-colour mark using `currentColor`
- `logo-mark-white.svg` — Reversed white mark for dark or indigo surfaces
- `logo-mark-email.png` — 2x PNG (`64x64`, displayed at `32x32`) for transactional email clients

## 2. Wordmark
The wordmark is always rendered as **live text** from `NEXT_PUBLIC_PRODUCT_NAME` using the **Newsreader** serif typeface (`font-serif font-semibold tracking-tight`). Never bake the wordmark into an SVG or PNG asset so product name changes require zero redesign.

Use `components/brand/Logo.tsx` (`variant="lockup"` or `variant="mark"`) for web UI, and `components/brand/LogoPdf.tsx` for React-PDF documents.

## 3. Colours
| Role | Name | Hex | Notes |
| --- | --- | --- | --- |
| Primary Brand | Indigo Dye | `#28307A` | Frame and two ledger lines (light surfaces); `#9AA5F5` in dark mode |
| Secondary Accent | Turmeric Gold | `#B87A0A` | Check mark accent (`#E3A93A` in dark mode); graphics only |
| Light Canvas | Editorial Paper | `#FAF8F3` | Default light background and icon backing |
| Dark Ink / Surface | Midnight Indigo | `#1B1D2A` | Wordmark text (`#12131C` / `#1A1C28` in dark mode) |

Maximum two colours in the mark at any time. No gradients, drop shadows, glows, textures, or 3D effects.

## 4. Minimum Size & Clear Space
- **Minimum size:** `16px × 16px` digital (`12mm` print). Never render smaller than `16px`.
- **Clear space:** Maintain a minimum clear space on all four sides equal to **one quarter of the mark's height** (`h / 4`). No text, rules, or badges may enter this zone.
- **Maskable PWA icon:** Keep the entire mark inside the central **80% safe zone** (`public/icons/icon-maskable-512.png`).

## 5. Correct & Incorrect Uses
**Do:**
- Use `logo-mark.svg` on `#FAF8F3` or `#FFFFFF` backgrounds.
- Use `logo-mark-mono.svg` when constrained to a single ink colour or inside monochrome headers/footers.
- Use `logo-mark-white.svg` on dark (`#12131C`) or `#28307A` backgrounds.
- Pair `aria-hidden="true"` with the mark when adjacent to the visible wordmark; provide `role="img"` and `aria-label` when used standalone.

**Do not:**
- Stretch, rotate, or alter the stroke weight or proportions of the mark.
- Add gradients, drop shadows, outer glows, or background boxes around the lockup.
- Bake the product name into the SVG or change the amber check mark to unrelated brand colours.
- Replace a college's own uploaded logo in the Owner/Teacher shells when one is configured; use the platform mark only as the small fallback when a college has no uploaded logo.
