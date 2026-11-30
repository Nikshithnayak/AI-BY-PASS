import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create Free Account",
  description:
    "Start removing AI metadata, watermarks, and tracking tags from images, videos, resumes, PDFs, and PPTX decks with 50 MB free storage.",
  alternates: { canonical: "/register" },
};

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}
