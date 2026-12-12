import React from "react";
import type { Metadata } from "next";
import { loadPublicCollege } from "@/lib/public-college";

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const college = await loadPublicCollege(slug);
  if (!college?.logoUrl) return {};

  return {
    icons: {
      icon: [{ url: college.logoUrl }],
      shortcut: [{ url: college.logoUrl }],
      apple: [{ url: college.logoUrl }],
    },
  };
}

export default function PublicCollegeLayout({ children }: LayoutProps) {
  return <>{children}</>;
}
