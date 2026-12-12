import React from "react";
import { CountUp } from "@/components/public-ui/Motion";

export function Stat({
  value,
  prefix = "",
  suffix = "",
  label,
  detail,
  animate = true,
  className = "",
}: {
  value: number | string;
  prefix?: string;
  suffix?: string;
  label: string;
  detail?: string;
  animate?: boolean;
  className?: string;
}) {
  return (
    <div className={`border-t border-[var(--pub-rule-strong)] pt-4 text-left ${className}`}>
      <div className="pub-font-display text-[clamp(2rem,3vw+0.5rem,3.25rem)] leading-[1.02] font-medium text-text-main tabular-nums">
        {typeof value === "number" && animate ? (
          <CountUp value={value} prefix={prefix} suffix={suffix} />
        ) : (
          <span>
            {prefix}
            {typeof value === "number" ? value.toLocaleString("en-US") : value}
            {suffix}
          </span>
        )}
      </div>
      <div className="pub-font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted mt-2">
        {label}
      </div>
      {detail && (
        <div className="pub-font-sans text-xs text-text-muted mt-1">{detail}</div>
      )}
    </div>
  );
}
