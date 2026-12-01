import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create Free Account",
  description:
    "Create your AI CONTENT REMOVER account with 50 MB free storage to clean AI metadata, watermarks & tracking from media and docs.",
  alternates: { canonical: "/register" },
  robots: { index: false, follow: false },
};

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}
