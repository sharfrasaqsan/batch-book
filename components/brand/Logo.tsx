import React from "react";
import { getSiteConfig } from "@/content/site";

export type LogoVariant = "mark" | "lockup";
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | number;
export type LogoColor = "brand" | "mono" | "white";

const SIZE_MAP: Record<Exclude<LogoSize, number>, number> = {
  xs: 20,
  sm: 24,
  md: 28,
  lg: 36,
  xl: 48,
};

const TEXT_SIZE_MAP: Record<Exclude<LogoSize, number>, string> = {
  xs: "text-sm",
  sm: "text-base",
  md: "text-lg",
  lg: "text-xl",
  xl: "text-2xl",
};

export interface LogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  color?: LogoColor;
  className?: string;
  wordmarkClassName?: string;
  label?: string;
  productName?: string;
}

export function Logo({
  variant = "lockup",
  size = "md",
  color = "brand",
  className = "",
  wordmarkClassName = "",
  label,
  productName: productNameProp,
}: LogoProps) {
  const pixelSize = typeof size === "number" ? size : SIZE_MAP[size];
  const textSizeClass = typeof size === "number" ? "text-lg" : TEXT_SIZE_MAP[size];
  const productName = productNameProp ?? getSiteConfig().productName;

  const frameClass =
    color === "white"
      ? "stroke-white"
      : color === "mono"
        ? "stroke-current"
        : "stroke-[#1F5C4D] dark:stroke-[#4EA892]";

  const checkClass =
    color === "white"
      ? "stroke-white"
      : color === "mono"
        ? "stroke-current"
        : "stroke-[#D97706] dark:stroke-[#F59E0B]";

  const wordmarkColorClass =
    color === "white"
      ? "text-white"
      : color === "mono"
        ? "text-current"
        : "text-[#1C1F23] dark:text-[#FAF9F6]";

  const isDecorative = variant === "lockup";

  const markSvg = (
    <svg
      width={pixelSize}
      height={pixelSize}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden={isDecorative ? "true" : undefined}
      role={isDecorative ? undefined : "img"}
      aria-label={isDecorative ? undefined : (label ?? productName)}
    >
      <rect
        x="10"
        y="10"
        width="44"
        height="44"
        rx="9"
        strokeWidth="4.5"
        className={frameClass}
      />
      <line
        x1="20"
        y1="22"
        x2="44"
        y2="22"
        strokeWidth="4.5"
        strokeLinecap="round"
        className={frameClass}
      />
      <line
        x1="20"
        y1="31.5"
        x2="44"
        y2="31.5"
        strokeWidth="4.5"
        strokeLinecap="round"
        className={frameClass}
      />
      <path
        d="M20 41.5L26 46.5L44 37.5"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={checkClass}
      />
    </svg>
  );

  if (variant === "mark") {
    return <span className={`inline-flex items-center ${className}`}>{markSvg}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {markSvg}
      <span
        className={`font-serif font-semibold tracking-tight leading-none ${textSizeClass} ${wordmarkColorClass} ${wordmarkClassName}`}
      >
        {productName}
      </span>
    </span>
  );
}
