import React from "react";

export interface RuledListItem {
  label: React.ReactNode;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
}

export function RuledList({
  items,
  dotted = false,
  className = "",
}: {
  items: RuledListItem[];
  dotted?: boolean;
  className?: string;
}) {
  return (
    <ul className={`border-t border-[var(--pub-rule)] divide-y divide-[var(--pub-rule)] ${className}`}>
      {items.map((item, idx) => (
        <li
          key={idx}
          className="py-3 px-2 -mx-2 rounded-[4px] hover:bg-primary-soft/35 transition-colors flex items-baseline justify-between gap-3"
        >
          <div className="min-w-0 shrink-0">
            <span className="pub-font-sans text-sm font-medium text-text-main">
              {item.label}
            </span>
            {item.sublabel && (
              <span className="block pub-font-mono text-[11px] text-text-muted mt-0.5">
                {item.sublabel}
              </span>
            )}
          </div>

          {dotted && (
            <span
              aria-hidden="true"
              className="flex-1 border-b border-dotted border-[var(--pub-rule-strong)] min-w-[24px] self-end mb-1"
            />
          )}

          <div className="pub-font-mono text-sm font-medium text-text-main tabular-nums text-right shrink-0">
            {item.value}
          </div>
        </li>
      ))}
    </ul>
  );
}
