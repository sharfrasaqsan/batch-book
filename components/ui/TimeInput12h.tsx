"use client";

import React from "react";

export interface TimeInput12hProps {
  id?: string;
  value?: string; // 24-hour "HH:mm"
  onChange: (value24: string) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const BASE_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function parse24hTo12h(value24?: string): {
  hour12: number;
  minute: number;
  period: "AM" | "PM";
} {
  if (!value24 || !value24.includes(":")) {
    return { hour12: 9, minute: 0, period: "AM" };
  }
  const [hStr, mStr] = value24.split(":");
  const h24 = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h24) || isNaN(m)) {
    return { hour12: 9, minute: 0, period: "AM" };
  }
  const period: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute: m, period };
}

export function format12hTo24h(
  hour12: number,
  minute: number,
  period: "AM" | "PM"
): string {
  let h24 = hour12 % 12;
  if (period === "PM") {
    h24 += 12;
  }
  const hStr = h24 < 10 ? `0${h24}` : `${h24}`;
  const mStr = minute < 10 ? `0${minute}` : `${minute}`;
  return `${hStr}:${mStr}`;
}

export function TimeInput12h({
  id,
  value = "09:00",
  onChange,
  disabled = false,
  className = "",
}: TimeInput12hProps) {
  const { hour12, minute, period } = parse24hTo12h(value);

  const minuteOptions = BASE_MINUTES.includes(minute)
    ? BASE_MINUTES
    : [...BASE_MINUTES, minute].sort((a, b) => a - b);

  const selectClass =
    "h-9 bg-transparent text-[#1C1F23] text-xs font-medium tabular-nums focus:outline-none disabled:opacity-60 cursor-pointer appearance-none text-center px-1.5 rounded hover:bg-[#FAF9F6] min-w-0";

  return (
    <div
      id={id}
      className={`w-full min-w-0 overflow-hidden flex items-center justify-between rounded-[6px] border border-[#E4E1DA] bg-white px-2 focus-within:border-[#1F5C4D] focus-within:ring-1 focus-within:ring-[#1F5C4D] ${
        disabled ? "opacity-60 bg-[#FAF9F6]" : ""
      } ${className}`}
    >
      <div className="flex items-center min-w-0">
        <select
          aria-label="Hour"
          value={hour12}
          disabled={disabled}
          onChange={(e) =>
            onChange(format12hTo24h(parseInt(e.target.value, 10), minute, period))
          }
          className={selectClass}
        >
          {HOURS_12.map((h) => (
            <option key={h} value={h}>
              {h < 10 ? `0${h}` : h}
            </option>
          ))}
        </select>

        <span className="text-xs font-semibold text-[#5F6670] px-0.5 select-none">:</span>

        <select
          aria-label="Minute"
          value={minute}
          disabled={disabled}
          onChange={(e) =>
            onChange(format12hTo24h(hour12, parseInt(e.target.value, 10), period))
          }
          className={selectClass}
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              {m < 10 ? `0${m}` : m}
            </option>
          ))}
        </select>
      </div>

      <select
        aria-label="AM or PM"
        value={period}
        disabled={disabled}
        onChange={(e) =>
          onChange(format12hTo24h(hour12, minute, e.target.value as "AM" | "PM"))
        }
        className={`${selectClass} font-semibold text-[#1F5C4D] bg-[#E6F0EC]/60 px-2 py-1 h-7 rounded`}
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}
