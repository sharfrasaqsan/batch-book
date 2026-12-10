import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Choose College | BatchBook",
  robots: { index: false, follow: false },
};

export default function ChooseCollegeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
