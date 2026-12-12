import React from "react";

export interface MarketingPageBannerProps {
  eyebrow: string;
  title: string;
  description: string;
  overlap?: boolean;
  children?: React.ReactNode;
}

export function MarketingPageBanner({
  eyebrow,
  title,
  description,
  overlap = true,
  children,
}: MarketingPageBannerProps) {
  return (
    <section className="relative overflow-hidden bg-primary text-on-primary border-b border-primary-hover">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        className={`relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 ${
          overlap ? "pb-16 sm:pb-20" : "pb-12 sm:pb-16"
        }`}
      >
        <div className="max-w-3xl">
          <div className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-surface/15 border border-surface/25 text-primary-soft text-[11px] font-semibold uppercase tracking-wider">
            {eyebrow}
          </div>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] text-on-primary">
            {title}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-primary-soft leading-relaxed max-w-2xl">
            {description}
          </p>
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </section>
  );
}
