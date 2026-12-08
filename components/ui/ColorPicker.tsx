"use client";

import React from "react";
import { CLASS_COLOR_PALETTE } from "@/lib/class-colors";
import { Check } from "lucide-react";

interface ColorPickerProps {
  value?: string;
  onChange: (colorId: string) => void;
  className?: string;
  label?: string;
  usedColors?: string[];
  helperText?: string;
}

export function ColorPicker({
  value,
  onChange,
  className = "",
  label = "Class Color Theme",
  usedColors = [],
  helperText,
}: ColorPickerProps) {
  const normalizedUsed = new Set(usedColors.map((c) => c.toLowerCase()));

  // Hide colors already in use by other classes (always keep the currently selected color visible)
  const availableColors = CLASS_COLOR_PALETTE.filter((color) => {
    const isSelected = value?.toLowerCase() === color.id.toLowerCase();
    const isUsed = normalizedUsed.has(color.id.toLowerCase());
    return isSelected || !isUsed;
  });

  // Fallback only if every palette color is exhausted
  const allExhausted = availableColors.length === 0;
  const visibleColors = allExhausted ? CLASS_COLOR_PALETTE : availableColors;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-text-main">{label}</label>
        {value && (
          <span className="text-[11px] font-medium text-text-muted capitalize">
            {CLASS_COLOR_PALETTE.find((c) => c.id === value)?.name || value}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {visibleColors.map((color) => {
          const isSelected = value?.toLowerCase() === color.id.toLowerCase();

          return (
            <button
              key={color.id}
              type="button"
              onClick={() => onChange(color.id)}
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer relative ${
                isSelected
                  ? "ring-2 ring-offset-2 ring-primary scale-110 shadow-xs z-10"
                  : "hover:scale-105 opacity-90 hover:opacity-100 ring-1 ring-black/10"
              }`}
              style={{ backgroundColor: color.hex }}
              title={`${color.name} (Available)`}
              aria-label={`Select ${color.name} color`}
            >
              {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[2.5]" />}
            </button>
          );
        })}
      </div>

      {helperText ? (
        <p className="text-[11px] text-text-muted">{helperText}</p>
      ) : allExhausted ? (
        <p className="text-[11px] text-text-muted">
          All {CLASS_COLOR_PALETTE.length} colors are currently in use.
        </p>
      ) : normalizedUsed.size > 0 ? (
        <p className="text-[11px] text-text-muted">
          Colors already assigned to other classes are hidden ({visibleColors.length} available).
        </p>
      ) : null}
    </div>
  );
}
