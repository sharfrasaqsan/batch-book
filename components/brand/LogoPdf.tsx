import React from "react";
import { Svg, Rect, G, Circle, Path } from "@react-pdf/renderer";

export interface LogoPdfProps {
  size?: number;
  monochrome?: boolean;
}

export function LogoPdf({ size = 28, monochrome = false }: LogoPdfProps) {
  const tileFill = monochrome ? "#1B1D2A" : "#28307A";
  const topDotFill = monochrome ? "#FFFFFF" : "#E3A93A";
  const fgFill = "#FFFFFF";

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect width={64} height={64} rx={14} fill={tileFill} />
      <G transform="translate(0 1.2)">
        <Circle cx={32} cy={14.8} r={6.2} fill={topDotFill} />
        <Circle cx={20} cy={23.2} r={6.2} fill={fgFill} />
        <Circle cx={44} cy={23.2} r={6.2} fill={fgFill} />
        <Path
          d="M31 36 C25 33 17 33 9.5 35.5 V52 C17 49.5 25 49.5 31 53 Z"
          fill={fgFill}
        />
        <Path
          d="M33 36 C39 33 47 33 54.5 35.5 V52 C47 49.5 39 49.5 33 53 Z"
          fill={fgFill}
        />
      </G>
    </Svg>
  );
}
