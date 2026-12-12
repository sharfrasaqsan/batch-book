import React from "react";

export interface SectionProps {
  id?: string;
  children: React.ReactNode;
  rail?: React.ReactNode;
  topRule?: boolean;
  className?: string;
}

/**
 * 12-column editorial grid section with a generous left margin rail and 1px hairline top rule.
 * Asymmetric and left-aligned by default.
 */
export function Section({
  id,
  children,
  rail,
  topRule = true,
  className = "",
}: SectionProps) {
  return (
    <section
      id={id}
      className={`w-full ${topRule ? "border-t border-[var(--pub-rule)]" : ""} ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-3 text-left">{rail}</div>
          <div className="lg:col-span-9 text-left min-w-0">{children}</div>
        </div>
      </div>
    </section>
  );
}
