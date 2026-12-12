import React from "react";

type HeadingSize = "display" | "h1" | "h2" | "h3";

export function DisplayHeading({
  as = "h2",
  size = "h2",
  align = "left",
  children,
  className = "",
}: {
  as?: "h1" | "h2" | "h3" | "p";
  size?: HeadingSize;
  align?: "left" | "center";
  children: React.ReactNode;
  className?: string;
}) {
  const Tag = as;

  const sizeStyles: Record<HeadingSize, string> = {
    display: "text-[var(--pub-text-display)] leading-[1.02] tracking-[-0.025em]",
    h1: "text-[var(--pub-text-h1)] leading-[1.06] tracking-[-0.02em]",
    h2: "text-[var(--pub-text-h2)] leading-[1.08] tracking-[-0.015em]",
    h3: "text-[var(--pub-text-h3)] leading-[1.12] tracking-[-0.01em]",
  };

  const alignClass = align === "center" ? "text-center" : "text-left";

  return (
    <Tag
      className={`pub-font-display font-medium text-text-main ${sizeStyles[size]} ${alignClass} ${className}`}
    >
      {children}
    </Tag>
  );
}
