import React from "react";
import { notFound } from "next/navigation";
import { publicFontClassName } from "@/lib/public-fonts";
import {
  Section,
  Eyebrow,
  DisplayHeading,
  Lead,
  RuledList,
  Stat,
  PublicButton,
  Tag,
  Figure,
  Reveal,
} from "@/components/public-ui";

export const dynamic = "force-dynamic";

function PublicPrimitivesShowcase({ mode }: { mode: "375" | "1440" }) {
  return (
    <div className="public-system border border-[var(--pub-rule-strong)] rounded-[6px] overflow-hidden bg-background text-text-main">
      <div className="px-4 py-2 border-b border-[var(--pub-rule)] bg-surface flex items-center justify-between">
        <span className="pub-font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted">
          Viewport Preview
        </span>
        <span className="pub-font-mono text-[11px] font-medium text-primary tabular-nums">
          {mode === "375" ? "375 px (Mobile)" : "1440 px (Desktop)"}
        </span>
      </div>

      {/* Asymmetric Left-Aligned Hero Sample */}
      <Section
        topRule={false}
        rail={<Eyebrow number="01" label="Editorial Display" />}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Tag tone="accent">Light Mode Only</Tag>
            <Tag>Max 6px Radius</Tag>
            <Tag>Zero Shadows</Tag>
          </div>
          <DisplayHeading as="h1" size={mode === "375" ? "h1" : "display"}>
            Timetables that never clash.
          </DisplayHeading>
          <Lead>
            Newsreader display with optical sizing, IBM Plex Sans for body copy, and IBM Plex Mono for numbering, rates, and metadata.
          </Lead>
          <p className="pub-font-sans text-sm text-text-muted">
            Sinhala &amp; Tamil fallback: සිංහල පන්ති කාලසටහන &bull; தமிழ் வகுப்பு அட்டவணை
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-6">
            <PublicButton variant="primary" href="/pricing">
              View Plans
            </PublicButton>
            <PublicButton variant="secondary" href="/guide">
              Read the handbook
            </PublicButton>
          </div>
        </div>
      </Section>

      {/* RuledList + Dotted Leaders */}
      <Section rail={<Eyebrow number="02" label="Ruled Ledger" />}>
        <Reveal className="space-y-4">
          <DisplayHeading as="h2" size="h3">
            Fee &amp; Schedule Breakdown
          </DisplayHeading>
          <RuledList
            dotted
            items={[
              {
                label: "Grade 11 Combined Mathematics",
                sublabel: "Mondays 15:00 – 17:00",
                value: "LKR 2,500",
              },
              {
                label: "Grade 12 Physics",
                sublabel: "Wednesdays 16:30 – 18:30",
                value: "LKR 3,000",
              },
              {
                label: "Starter Plan (Up to 100 students)",
                sublabel: "Monthly LKR billing",
                value: "LKR 1,000",
              },
            ]}
          />
        </Reveal>
      </Section>

      {/* Stats + Figure */}
      <Section rail={<Eyebrow number="03" label="Metrics & Figure" />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
          <Stat
            value={1000}
            prefix="LKR "
            label="Starter Monthly Plan"
            detail="Tabular numerals with CountUp on first view"
          />
          <Stat
            value={14}
            suffix=" Days"
            label="Free Trial Period"
            detail="Zero card required to evaluate"
          />
        </div>

        <Figure
          index="01"
          caption="Asymmetric 12-column editorial figure with 1px hairline border and no drop shadow."
        >
          <div className="p-4 bg-surface flex items-center justify-between border-b border-[var(--pub-rule)]">
            <span className="pub-font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
              Sample Ledger Frame
            </span>
            <span className="pub-font-mono text-[11px] text-primary tabular-nums">
              1px Hairline
            </span>
          </div>
          <div className="p-6 bg-background">
            <p className="pub-font-sans text-sm text-text-main">
              Left-aligned content container inside Figure primitive.
            </p>
          </div>
        </Figure>
      </Section>
    </div>
  );
}

export default function DesignPublicSystemPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className={`${publicFontClassName} public-system min-h-screen bg-background text-text-main py-10 px-4 sm:px-8 space-y-12`}>
      <div className="max-w-[1440px] mx-auto space-y-3 border-b border-[var(--pub-rule-strong)] pb-6">
        <Eyebrow number="P0" label="Public Design System (404 in Production)" />
        <DisplayHeading as="h1" size="h1">
          Public Primitives at 375 px &amp; 1440 px
        </DisplayHeading>
        <Lead>
          Light-mode editorial system for app/(marketing) and app/c. Zero shadows, max 6 px radius, 1 px rules, and optical-sized Newsreader display typography.
        </Lead>
      </div>

      {/* 375px Mobile Frame */}
      <div className="max-w-[1440px] mx-auto space-y-3">
        <Eyebrow number="A" label="375 px Mobile Width" />
        <div className="w-[375px] max-w-full overflow-x-auto">
          <PublicPrimitivesShowcase mode="375" />
        </div>
      </div>

      {/* 1440px Desktop Frame */}
      <div className="max-w-[1440px] mx-auto space-y-3">
        <Eyebrow number="B" label="1440 px Desktop Width" />
        <div className="w-full overflow-x-auto">
          <div className="min-w-[1024px] max-w-[1440px]">
            <PublicPrimitivesShowcase mode="1440" />
          </div>
        </div>
      </div>
    </main>
  );
}
