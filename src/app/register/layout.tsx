import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Create Free Studio Account",
  description:
    "Create your free workspace account with 50 MB encrypted storage to strip C2PA provenance, EXIF GPS, and corner logos.",
  path: "/register",
  robots: { index: false, follow: true },
});

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}
