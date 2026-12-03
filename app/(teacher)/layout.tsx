import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  manifest: "/admin-manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "College Manager",
  },
};

export default function TeacherGroupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
