import { notFound } from "next/navigation";
import React from "react";

export const dynamic = "force-dynamic";

type MarkProps = {
  size: number;
  monochrome?: boolean;
  onDark?: boolean;
};

/**
 * Option A: Solid rounded square (#28307A) with two knocked-out horizontal ledger
 * lines and a turmeric gold check mark in place of the third line.
 */
function LedgerTickOptionA({ size, monochrome = false, onDark = false }: MarkProps) {
  const maskId = `ledger-a-${size}-${monochrome ? "m" : "c"}-${onDark ? "d" : "l"}`;
  const primary = monochrome ? "currentColor" : onDark ? "#9AA5F5" : "#28307A";
  const accent = monochrome ? "currentColor" : "#E3A93A";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="8" y="8" width="48" height="48" rx="10" fill="white" />
          <line
            x1="19"
            y1="21"
            x2="45"
            y2="21"
            stroke="black"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <line
            x1="19"
            y1="31"
            x2="45"
            y2="31"
            stroke="black"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {monochrome ? (
            <path
              d="M19 42.5L25.5 48L45 37.5"
              stroke="black"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
        </mask>
      </defs>
      <rect
        x="8"
        y="8"
        width="48"
        height="48"
        rx="10"
        fill={primary}
        mask={`url(#${maskId})`}
      />
      {!monochrome ? (
        <path
          d="M19 42.5L25.5 48L45 37.5"
          stroke={accent}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}

/**
 * Option B: Outlined rounded square (#28307A) with two horizontal ledger lines
 * and a turmeric gold check mark in place of the third line.
 */
function LedgerTickOptionB({ size, monochrome = false, onDark = false }: MarkProps) {
  const primary = monochrome ? "currentColor" : onDark ? "#9AA5F5" : "#28307A";
  const accent = monochrome ? "currentColor" : onDark ? "#E3A93A" : "#B87A0A";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="10"
        width="44"
        height="44"
        rx="9"
        stroke={primary}
        strokeWidth="4.5"
      />
      <line
        x1="20"
        y1="22"
        x2="44"
        y2="22"
        stroke={primary}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <line
        x1="20"
        y1="31.5"
        x2="44"
        y2="31.5"
        stroke={primary}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M20 41.5L26 46.5L44 37.5"
        stroke={accent}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Option C: Solid rounded square (#28307A) with editorial heavier stroke weight,
 * stepped second line, and turmeric gold check mark in the lower row.
 */
function LedgerTickOptionC({ size, monochrome = false, onDark = false }: MarkProps) {
  const maskId = `ledger-c-${size}-${monochrome ? "m" : "c"}-${onDark ? "d" : "l"}`;
  const primary = monochrome ? "currentColor" : onDark ? "#9AA5F5" : "#28307A";
  const accent = monochrome ? "currentColor" : "#E3A93A";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="white" />
          <line
            x1="19"
            y1="21.5"
            x2="45"
            y2="21.5"
            stroke="black"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="19"
            y1="32"
            x2="36"
            y2="32"
            stroke="black"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {monochrome ? (
            <path
              d="M19 42.5L25.5 47.5L45 35.5"
              stroke="black"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
        </mask>
      </defs>
      <rect
        x="8"
        y="8"
        width="48"
        height="48"
        rx="12"
        fill={primary}
        mask={`url(#${maskId})`}
      />
      {!monochrome ? (
        <path
          d="M19 42.5L25.5 47.5L45 35.5"
          stroke={accent}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}

const SIZES = [16, 32, 64, 128] as const;

const OPTIONS = [
  {
    id: "A",
    title: "Option A — Solid Ledger + Amber Check (Recommended)",
    description:
      "Solid #28307A rounded square (rx=10) with two equal knocked-out ledger lines and a turmeric gold check mark in place of the third line. High silhouette contrast at 16px.",
    Component: LedgerTickOptionA,
  },
  {
    id: "B",
    title: "Option B — Framed Ledger + Amber Check",
    description:
      "Outlined #28307A rounded square with matching horizontal lines and turmeric gold check mark. Lighter visual weight on editorial backgrounds.",
    Component: LedgerTickOptionB,
  },
  {
    id: "C",
    title: "Option C — Solid Stepped Ledger + Bold Check",
    description:
      "Softer corners (rx=12), heavier 5px strokes, stepped second ledger line, and bold warm amber check mark rising into the lower-right space.",
    Component: LedgerTickOptionC,
  },
] as const;

export default function DesignLogoPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background text-text-main py-10 px-6">
      <div className="max-w-5xl mx-auto space-y-10">
        <header className="border-b border-border pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Step L Checkpoint 1 · Dev-Only Preview
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-text-main mt-1">
            Ledger Tick — Logo Concept Preview
          </h1>
          <p className="text-sm text-text-muted mt-2 max-w-2xl">
            Clean geometric SVG marks tested at 16, 32, 64, and 128 px on light (#FAF8F3) and
            dark (#12131C) surfaces, in full colour (#28307A + turmeric gold) and single colour
            (currentColor). This route returns 404 in production.
          </p>
        </header>

        <div className="space-y-10">
          {OPTIONS.map(({ id, title, description, Component }) => (
            <section
              key={id}
              data-testid={`logo-option-${id}`}
              className="rounded-lg border border-border bg-white p-6 space-y-6"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-text-main">{title}</h2>
                <p className="text-sm text-text-muted mt-1">{description}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Light Surface: Full Colour */}
                <div className="rounded-md border border-border bg-background p-5 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Light (#FAF8F3) · Full Colour
                  </div>
                  <div className="flex items-end gap-6 flex-wrap">
                    {SIZES.map((sz) => (
                      <div key={sz} className="flex flex-col items-center gap-2">
                        <div className="flex items-center justify-center p-1">
                          <Component size={sz} />
                        </div>
                        <span className="text-xs tabular-nums text-text-muted">{sz}px</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Light Surface: Single Colour */}
                <div className="rounded-md border border-border bg-background text-text-main p-5 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Light (#FAF8F3) · Single Colour
                  </div>
                  <div className="flex items-end gap-6 flex-wrap">
                    {SIZES.map((sz) => (
                      <div key={sz} className="flex flex-col items-center gap-2">
                        <div className="flex items-center justify-center p-1">
                          <Component size={sz} monochrome />
                        </div>
                        <span className="text-xs tabular-nums text-text-muted">{sz}px</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dark Surface: Full Colour */}
                <div className="rounded-md border border-[#2C3138] bg-text-main text-background p-5 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#A0A8B0]">
                    Dark (#12131C) · Full Colour
                  </div>
                  <div className="flex items-end gap-6 flex-wrap">
                    {SIZES.map((sz) => (
                      <div key={sz} className="flex flex-col items-center gap-2">
                        <div className="flex items-center justify-center p-1">
                          <Component size={sz} onDark />
                        </div>
                        <span className="text-xs tabular-nums text-[#A0A8B0]">{sz}px</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dark Surface: Single Colour */}
                <div className="rounded-md border border-[#2C3138] bg-text-main text-background p-5 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#A0A8B0]">
                    Dark (#12131C) · Single Colour
                  </div>
                  <div className="flex items-end gap-6 flex-wrap">
                    {SIZES.map((sz) => (
                      <div key={sz} className="flex flex-col items-center gap-2">
                        <div className="flex items-center justify-center p-1">
                          <Component size={sz} monochrome onDark />
                        </div>
                        <span className="text-xs tabular-nums text-[#A0A8B0]">{sz}px</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
