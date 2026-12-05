import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset Password | Tutorial College Manager",
  robots: { index: false, follow: false },
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
