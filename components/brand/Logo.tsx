import React from "react";
import { LOCKUP_DARK_INNER, LOCKUP_LIGHT_INNER } from "./lockup-svg";

export type LogoVariant = "mark" | "lockup" | "bare";
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | number;
export type LogoColor = "brand" | "mono" | "white";

const SIZE_MAP: Record<Exclude<LogoSize, number>, number> = {
  xs: 20,
  sm: 24,
  md: 28,
  lg: 36,
  xl: 48,
};

export interface LogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  color?: LogoColor;
  className?: string;
  wordmarkClassName?: string;
  label?: string;
  decorative?: boolean;
  productName?: string;
}

function MarkGeometrySmallLight() {
  return (
    <>
      <rect width="64" height="64" rx="14" fill="#28307A" />
      <g transform="translate(0 1.2)">
        <circle cx="32" cy="14" r="7.6" fill="#E3A93A" />
        <circle cx="18.5" cy="24" r="7.6" fill="#FFFFFF" />
        <circle cx="45.5" cy="24" r="7.6" fill="#FFFFFF" />
        <path d="M31 38.5 C25 35.5 17 35.5 9.5 38.0 V54.5 C17 52.0 25 52.0 31 55.5 Z" fill="#FFFFFF" />
        <path d="M33 38.5 C39 35.5 47 35.5 54.5 38.0 V54.5 C47 52.0 39 52.0 33 55.5 Z" fill="#FFFFFF" />
      </g>
    </>
  );
}

function MarkGeometryLight() {
  return (
    <>
      <rect width="64" height="64" rx="14" fill="#28307A" />
      <g transform="translate(0 1.2)">
        <circle cx="32" cy="14.8" r="6.2" fill="#E3A93A" />
        <circle cx="20" cy="23.2" r="6.2" fill="#FFFFFF" />
        <circle cx="44" cy="23.2" r="6.2" fill="#FFFFFF" />
        <path d="M31 36 C25 33 17 33 9.5 35.5 V52 C17 49.5 25 49.5 31 53 Z" fill="#FFFFFF" />
        <path d="M33 36 C39 33 47 33 54.5 35.5 V52 C47 49.5 39 49.5 33 53 Z" fill="#FFFFFF" />
      </g>
    </>
  );
}

function MarkGeometryDark() {
  return (
    <>
      <rect width="64" height="64" rx="14" fill="#9AA5F5" />
      <g transform="translate(0 1.2)">
        <circle cx="32" cy="14.8" r="6.2" fill="#8A5A00" />
        <circle cx="20" cy="23.2" r="6.2" fill="#10132B" />
        <circle cx="44" cy="23.2" r="6.2" fill="#10132B" />
        <path d="M31 36 C25 33 17 33 9.5 35.5 V52 C17 49.5 25 49.5 31 53 Z" fill="#10132B" />
        <path d="M33 36 C39 33 47 33 54.5 35.5 V52 C47 49.5 39 49.5 33 53 Z" fill="#10132B" />
      </g>
    </>
  );
}

function MarkGeometryBare() {
  return (
    <g transform="translate(0 1.2)">
      <circle cx="32" cy="14.8" r="6.2" fill="#B87A0A" />
      <circle cx="20" cy="23.2" r="6.2" fill="#28307A" />
      <circle cx="44" cy="23.2" r="6.2" fill="#28307A" />
      <path d="M31 36 C25 33 17 33 9.5 35.5 V52 C17 49.5 25 49.5 31 53 Z" fill="#28307A" />
      <path d="M33 36 C39 33 47 33 54.5 35.5 V52 C47 49.5 39 49.5 33 53 Z" fill="#28307A" />
    </g>
  );
}

function MarkGeometryMono() {
  return (
    <g transform="translate(0 1.2)">
      <circle cx="32" cy="14.8" r="6.2" fill="currentColor" />
      <circle cx="20" cy="23.2" r="6.2" fill="currentColor" />
      <circle cx="44" cy="23.2" r="6.2" fill="currentColor" />
      <path d="M31 36 C25 33 17 33 9.5 35.5 V52 C17 49.5 25 49.5 31 53 Z" fill="currentColor" />
      <path d="M33 36 C39 33 47 33 54.5 35.5 V52 C47 49.5 39 49.5 33 53 Z" fill="currentColor" />
    </g>
  );
}

export function Logo({
  variant = "lockup",
  size = "md",
  color = "brand",
  className = "",
  label,
  decorative = false,
}: LogoProps) {
  const pixelSize = typeof size === "number" ? size : SIZE_MAP[size];
  const accessibleLabel = label ?? "BatchBook";

  const a11yProps = decorative
    ? { "aria-hidden": "true" as const }
    : { role: "img" as const, "aria-label": accessibleLabel };

  if (variant === "lockup") {
    const lockupWidth = Math.round((pixelSize * 274) / 64);

    if (color === "mono" || color === "white") {
      return (
        <span
          className={`inline-flex items-center gap-2 ${
            color === "white" ? "text-white" : "text-current"
          } ${className}`}
        >
          <svg
            width={pixelSize}
            height={pixelSize}
            viewBox="0 0 64 64"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
            aria-hidden="true"
          >
            <MarkGeometryMono />
          </svg>
          <span
            className="font-serif font-semibold tracking-tight leading-none"
            style={{ fontSize: Math.round(pixelSize * 0.62) }}
          >
            BatchBook
          </span>
        </span>
      );
    }

    return (
      <span className={`inline-flex items-center ${className}`}>
        <svg
          width={lockupWidth}
          height={pixelSize}
          viewBox="0 0 274 64"
          xmlns="http://www.w3.org/2000/svg"
          className="dark:hidden shrink-0"
          {...a11yProps}
          dangerouslySetInnerHTML={{ __html: LOCKUP_LIGHT_INNER }}
        />
        <svg
          width={lockupWidth}
          height={pixelSize}
          viewBox="0 0 274 64"
          xmlns="http://www.w3.org/2000/svg"
          className="hidden dark:block shrink-0"
          {...a11yProps}
          dangerouslySetInnerHTML={{ __html: LOCKUP_DARK_INNER }}
        />
      </span>
    );
  }

  if (variant === "bare") {
    if (color === "mono" || color === "white") {
      return (
        <span
          className={`inline-flex items-center ${
            color === "white" ? "text-white" : "text-current"
          } ${className}`}
        >
          <svg
            width={pixelSize}
            height={pixelSize}
            viewBox="0 0 64 64"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
            {...a11yProps}
          >
            <MarkGeometryMono />
          </svg>
        </span>
      );
    }

    return (
      <span className={`inline-flex items-center ${className}`}>
        <svg
          width={pixelSize}
          height={pixelSize}
          viewBox="0 0 64 64"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          {...a11yProps}
        >
          <MarkGeometryBare />
        </svg>
      </span>
    );
  }

  // variant === "mark"
  if (color === "mono" || color === "white") {
    return (
      <span
        className={`inline-flex items-center ${
          color === "white" ? "text-white" : "text-current"
        } ${className}`}
      >
        <svg
          width={pixelSize}
          height={pixelSize}
          viewBox="0 0 64 64"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          {...a11yProps}
        >
          <MarkGeometryMono />
        </svg>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${className}`}>
      <svg
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 64 64"
        xmlns="http://www.w3.org/2000/svg"
        className="dark:hidden shrink-0"
        {...a11yProps}
      >
        {pixelSize < 40 ? <MarkGeometrySmallLight /> : <MarkGeometryLight />}
      </svg>
      <svg
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 64 64"
        xmlns="http://www.w3.org/2000/svg"
        className="hidden dark:block shrink-0"
        {...a11yProps}
      >
        <MarkGeometryDark />
      </svg>
    </span>
  );
}
