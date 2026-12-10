import { notFound } from "next/navigation";
import React from "react";
import { Logo } from "@/components/brand/Logo";

export const dynamic = "force-dynamic";

const SIZES = [16, 24, 32, 48, 64, 128] as const;

export default function DesignLogoPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background text-text-main p-6 sm:p-10 space-y-10 max-w-6xl mx-auto">
      <header className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Dev Brand Preview (404 in Production)
        </p>
        <h1 className="font-serif text-3xl font-semibold">
          BatchBook Logo Kit (People &amp; Book)
        </h1>
        <p className="text-sm text-text-muted">
          Mark, Lockup, Bare, and Mono variants rendered at 16, 24, 32, 48, 64, and 128 px on
          light and dark backgrounds.
        </p>
      </header>

      {/* Light Surface Preview */}
      <section className="space-y-6 rounded-lg border border-border bg-background p-6">
        <h2 className="font-serif text-xl font-semibold">Light Background</h2>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Mark (uses logo-mark-small below 40 px)
          </h3>
          <div className="flex flex-wrap items-end gap-6">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Logo variant="mark" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Bare (no tile)
          </h3>
          <div className="flex flex-wrap items-end gap-6">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Logo variant="bare" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Mono (currentColor)
          </h3>
          <div className="flex flex-wrap items-end gap-6 text-text-main">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Logo variant="mark" color="mono" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Lockup
          </h3>
          <div className="flex flex-wrap items-end gap-8">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-start gap-2">
                <Logo variant="lockup" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px height</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dark Surface Preview */}
      <section className="dark space-y-6 rounded-lg border border-border bg-background text-text-main p-6">
        <h2 className="font-serif text-xl font-semibold">Dark Background</h2>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Mark (Dark)
          </h3>
          <div className="flex flex-wrap items-end gap-6">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Logo variant="mark" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Mono (White / currentColor)
          </h3>
          <div className="flex flex-wrap items-end gap-6 text-white">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Logo variant="mark" color="mono" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Lockup (Dark)
          </h3>
          <div className="flex flex-wrap items-end gap-8">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-start gap-2">
                <Logo variant="lockup" size={s} />
                <span className="text-xs text-text-muted tabular-nums">{s}px height</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
