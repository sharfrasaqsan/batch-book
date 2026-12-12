import React from "react";

export function Figure({
  index,
  caption,
  children,
  className = "",
}: {
  index?: string;
  caption: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={`text-left ${className}`}>
      <div className="rounded-[4px] border border-[var(--pub-rule)] bg-surface overflow-hidden">
        {children}
      </div>
      <figcaption className="mt-2.5 flex items-baseline gap-2 text-xs text-text-muted">
        {index && (
          <span className="pub-font-mono text-[11px] text-primary tabular-nums shrink-0">
            Fig. {index}
          </span>
        )}
        <span className="pub-font-sans leading-relaxed">{caption}</span>
      </figcaption>
    </figure>
  );
}
