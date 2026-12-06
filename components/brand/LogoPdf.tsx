import React from "react";
import { Svg, Rect, Line, Path } from "@react-pdf/renderer";

export interface LogoPdfProps {
  size?: number;
  monochrome?: boolean;
}

export function LogoPdf({ size = 28, monochrome = false }: LogoPdfProps) {
  const primary = monochrome ? "#1C1F23" : "#1F5C4D";
  const accent = monochrome ? "#1C1F23" : "#D97706";

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect
        x={10}
        y={10}
        width={44}
        height={44}
        rx={9}
        fill="none"
        stroke={primary}
        strokeWidth={4.5}
      />
      <Line
        x1={20}
        y1={22}
        x2={44}
        y2={22}
        stroke={primary}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <Line
        x1={20}
        y1={31.5}
        x2={44}
        y2={31.5}
        stroke={primary}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <Path
        d="M20 41.5L26 46.5L44 37.5"
        fill="none"
        stroke={accent}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
