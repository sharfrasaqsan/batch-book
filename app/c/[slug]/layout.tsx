import React from "react";
import { publicFontClassName } from "@/lib/public-fonts";

export default function CollegePublicSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${publicFontClassName} public-system min-h-screen bg-background text-text-main`}>
      {children}
    </div>
  );
}
