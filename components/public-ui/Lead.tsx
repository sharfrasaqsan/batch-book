import React from "react";

export function Lead({
  children,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  const alignClass = align === "center" ? "text-center mx-auto" : "text-left";

  return (
    <p
      className={`pub-font-sans text-[var(--pub-text-lead)] leading-[1.6] text-text-muted max-w-[60ch] ${alignClass} ${className}`}
    >
      {children}
    </p>
  );
}
