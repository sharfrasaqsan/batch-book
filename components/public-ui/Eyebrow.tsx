import React from "react";

export function Eyebrow({
  number,
  label,
  className = "",
}: {
  number?: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`pub-font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted flex items-center gap-2 ${className}`}
    >
      {number && <span className="text-primary tabular-nums">{number} /</span>}
      <span>{label}</span>
    </div>
  );
}
