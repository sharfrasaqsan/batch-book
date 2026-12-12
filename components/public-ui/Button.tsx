import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface PublicButtonProps {
  variant?: "primary" | "secondary";
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  external?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function PublicButton({
  variant = "primary",
  href,
  onClick,
  type = "button",
  disabled = false,
  external = false,
  children,
  className = "",
}: PublicButtonProps) {
  const styles =
    variant === "primary"
      ? "min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center gap-2 rounded-[4px] bg-primary text-on-primary pub-font-sans text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      : "min-h-[44px] py-2 inline-flex items-center gap-2 pub-font-sans text-sm font-medium text-text-main border-b border-text-main hover:text-primary hover:border-primary transition-colors group";

  const content = (
    <>
      <span>{children}</span>
      {variant === "secondary" && (
        <ArrowRight
          className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      )}
    </>
  );

  if (href) {
    if (external) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${styles} ${className}`}
        >
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className={`${styles} ${className}`}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${styles} cursor-pointer ${className}`}
    >
      {content}
    </button>
  );
}
