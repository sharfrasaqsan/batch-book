import React from "react";

export function Tag({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent";
  className?: string;
}) {
  const toneClass =
    tone === "accent"
      ? "border-primary/40 bg-primary-soft text-primary"
      : "border-[var(--pub-rule-strong)] bg-surface text-text-main";

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[2px] border pub-font-mono text-[11px] uppercase tracking-[0.08em] ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}
