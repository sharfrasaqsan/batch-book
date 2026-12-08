import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  interactive?: boolean;
}

export function Card({
  as: Component = "div",
  className = "",
  children,
  interactive = false,
  ...props
}: CardProps) {
  const interactiveStyles = interactive
    ? "hover:border-primary hover:shadow-xs transition-colors cursor-pointer"
    : "";

  return (
    <Component
      className={`bg-surface border border-border rounded-[6px] p-4 text-text-main ${interactiveStyles} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`mb-3 pb-2 border-b border-border ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  as: Component = "h3",
  className = "",
  children,
  ...props
}: { as?: React.ElementType } & React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <Component className={`text-sm font-semibold text-text-main ${className}`} {...props}>
      {children}
    </Component>
  );
}
